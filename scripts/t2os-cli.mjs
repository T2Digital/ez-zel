#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { Command } from "commander";
import * as p from "@clack/prompts";
import pino from "pino";

function loadEnvFallback() {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return;
  try {
    const raw = fs.readFileSync(envPath, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq <= 0) continue;
      const key = trimmed.slice(0, eq).trim();
      let val = trimmed.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) {
        process.env[key] = val;
      }
    }
  } catch {
    // ignore .env parse failures
  }
}

loadEnvFallback();

const BASE_URL = (process.env.T2OS_BASE_URL || "https://t2os.app").replace(/\/+$/, "");
const STUDIO_URL = (process.env.T2OS_STUDIO_URL || "https://studio.t2os.app").replace(/\/+$/, "");
const ADMIN_SECRET =
  process.env.T2OS_ADMIN_SECRET ||
  process.env.ADMIN_API_SECRET ||
  process.env.ADMIN_SECRET_KEY ||
  "";
const SERVICE_KEY =
  process.env.T2_REMOTE_API_KEY ||
  process.env.TITO_STUDIO_API_KEY ||
  process.env.T2_AGENT_ADMIN_KEY ||
  "";

function buildAuthHeaders(extra = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...extra,
  };
  if (ADMIN_SECRET) {
    headers["x-admin-secret"] = ADMIN_SECRET;
  }
  if (SERVICE_KEY) {
    headers["x-api-key"] = SERVICE_KEY;
    headers["x-t2-api-key"] = SERVICE_KEY;
  }
  return headers;
}

async function fetchJson(url, options = {}) {
  const start = Date.now();
  const res = await fetch(url, {
    ...options,
    signal: options.signal || AbortSignal.timeout(15000),
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  return {
    status: res.status,
    ok: res.ok,
    latencyMs: Date.now() - start,
    data: json,
  };
}

function createLogger(verbose) {
  return pino(
    { level: verbose ? "debug" : "silent" },
    pino.destination(2)
  );
}

const program = new Command();
program
  .name("t2os")
  .description("T2OS Business-Core CLI & MCP Operations Tool")
  .version("1.0.0")
  .option("--json", "Output raw JSON")
  .option("--verbose", "Enable structured debug logs on stderr")
  .option("--base-url <url>", "Override T2OS base URL", BASE_URL)
  .option("--studio-url <url>", "Override Tito Studio base URL", STUDIO_URL);

program
  .command("health")
  .description("Ping T2OS and Tito Studio health endpoints")
  .action(async () => {
    const opts = program.opts();
    const log = createLogger(opts.verbose);
    const spin = !opts.json && process.stdout.isTTY ? p.spinner() : null;
    spin?.start("Checking T2OS & Tito Studio health...");

    const [t2osRes, studioRes] = await Promise.all([
      fetchJson(`${opts.baseUrl}/api/health`).catch((e) => ({ ok: false, status: 0, error: e.message })),
      fetchJson(`${opts.studioUrl}/api/health`).catch((e) => ({ ok: false, status: 0, error: e.message })),
    ]);

    spin?.stop("Health checks complete");
    log.debug({ t2osRes, studioRes }, "Health results");

    const summary = {
      t2os: { url: opts.baseUrl, ok: t2osRes.ok, status: t2osRes.status, latencyMs: t2osRes.latencyMs, data: t2osRes.data },
      studio: { url: opts.studioUrl, ok: studioRes.ok, status: studioRes.status, latencyMs: studioRes.latencyMs, data: studioRes.data },
    };

    if (opts.json) {
      console.log(JSON.stringify(summary, null, 2));
    } else {
      console.log(`T2OS   (${opts.baseUrl}): HTTP ${t2osRes.status} (${t2osRes.latencyMs || 0}ms)`);
      console.log(`Studio (${opts.studioUrl}): HTTP ${studioRes.status} (${studioRes.latencyMs || 0}ms)`);
    }
    if (!t2osRes.ok || !studioRes.ok) process.exitCode = 1;
  });

program
  .command("brand:list")
  .description("List unified brands from T2OS via /api/mcp/execute")
  .action(async () => {
    const opts = program.opts();
    const res = await fetchJson(`${opts.baseUrl}/api/mcp/execute`, {
      method: "POST",
      headers: buildAuthHeaders(),
      body: JSON.stringify({ tool: "brand.list", arguments: { limit: 100 } }),
    });
    if (!res.ok) {
      console.error(`Failed (${res.status}):`, res.data);
      process.exitCode = 1;
      return;
    }
    const brands = res.data?.result?.brands || [];
    if (opts.json) {
      console.log(JSON.stringify(brands, null, 2));
      return;
    }
    console.table(
      brands.map((b) => ({
        slug: b.slug,
        name: b.name,
        archetype: b.archetype,
        canonicalAppUrl: b.canonicalAppUrl,
        whatsapp: b.whatsappConnected,
        meta: b.metaConnected,
      }))
    );
  });

program
  .command("brand:audit-types")
  .description("Audit Store (store.t2os.app) vs Service (book.t2os.app) routing for all brands")
  .action(async () => {
    const opts = program.opts();
    const res = await fetchJson(`${opts.baseUrl}/api/mcp/execute`, {
      method: "POST",
      headers: buildAuthHeaders(),
      body: JSON.stringify({ tool: "brand.list", arguments: { limit: 100 } }),
    });
    if (!res.ok) {
      console.error(`Failed (${res.status}):`, res.data);
      process.exitCode = 1;
      return;
    }
    const brands = res.data?.result?.brands || [];
    const anomalies = [];
    for (const b of brands) {
      const expectedHost = b.archetype === "products_erp" ? "store.t2os.app/s/" : "book.t2os.app/b/";
      if (!String(b.canonicalAppUrl || "").includes(expectedHost)) {
        anomalies.push({ slug: b.slug, archetype: b.archetype, canonicalAppUrl: b.canonicalAppUrl });
      }
    }
    const report = { total: brands.length, anomaliesCount: anomalies.length, anomalies };
    if (opts.json) {
      console.log(JSON.stringify(report, null, 2));
    } else {
      console.log(`Audited ${brands.length} brands -> ${anomalies.length} URL mismatches found.`);
      if (anomalies.length > 0) console.table(anomalies);
    }
    if (anomalies.length > 0) process.exitCode = 1;
  });

program
  .command("studio:verify-sync")
  .description("Verify Tito Studio remote catalog and canonical OAuth callback URLs (zero onrender.com)")
  .option("--clinic <id>", "Clinic/brand ID for OAuth check", "clean_master")
  .action(async (cmdOpts) => {
    const opts = program.opts();
    const platforms = ["meta", "tiktok", "youtube", "snapchat", "x"];
    const checks = {};

    const catalogRes = await fetchJson(`${opts.studioUrl}/api/remote/catalog`, {
      headers: buildAuthHeaders(),
    }).catch((e) => ({ ok: false, status: 0, error: e.message }));
    const catalogStr = JSON.stringify(catalogRes.data || {});
    checks.hasStrategyTool = catalogStr.includes("strategy.generate_full_roadmap");

    checks.oauth = {};
    let hasOnrender = false;
    for (const pf of platforms) {
      const endpoint =
        pf === "x"
          ? `${opts.studioUrl}/api/x/auth/url?clinicId=${encodeURIComponent(cmdOpts.clinic)}`
          : `${opts.studioUrl}/api/${pf}/url?clinicId=${encodeURIComponent(cmdOpts.clinic)}`;
      const r = await fetchJson(endpoint, { headers: buildAuthHeaders() }).catch((e) => ({
        ok: false,
        status: 0,
        error: e.message,
      }));
      const authUrl = String(r.data?.url || r.data?.authUrl || "");
      const containsOnrender = authUrl.includes("onrender.com");
      if (containsOnrender) hasOnrender = true;
      checks.oauth[pf] = {
        status: r.status,
        hasCanonicalCallback: authUrl.includes("studio.t2os.app"),
        containsOnrender,
      };
    }

    if (opts.json) {
      console.log(JSON.stringify({ ok: !hasOnrender, checks }, null, 2));
    } else {
      console.log("Studio Strategy Tool Present:", checks.hasStrategyTool);
      console.table(checks.oauth);
    }
    if (hasOnrender) process.exitCode = 1;
  });

program
  .command("mcp:smoke")
  .description("Run MCP Gateway security & JSON-RPC smoke check on /api/mcp")
  .action(async () => {
    const opts = program.opts();
    const unauth = await fetchJson(`${opts.baseUrl}/api/mcp`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }),
    });

    const authToolsRes = await fetchJson(`${opts.baseUrl}/api/mcp/tools`, {
      headers: buildAuthHeaders(),
    });

    const mcpRpcRes = await fetchJson(`${opts.baseUrl}/api/mcp`, {
      method: "POST",
      headers: buildAuthHeaders({ Accept: "application/json, text/event-stream" }),
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 2,
        method: "tools/list",
        params: {},
      }),
    });

    const out = {
      unauthStatus: unauth.status,
      toolsEndpointStatus: authToolsRes.status,
      toolsCount: (authToolsRes.data?.tools || []).length,
      mcpRpcStatus: mcpRpcRes.status,
    };

    if (opts.json) {
      console.log(JSON.stringify(out, null, 2));
    } else {
      console.log("Unauthenticated /api/mcp HTTP:", out.unauthStatus, "(expected 401)");
      console.log("Authenticated /api/mcp/tools HTTP:", out.toolsEndpointStatus, "Tools:", out.toolsCount);
      console.log("Authenticated JSON-RPC /api/mcp HTTP:", out.mcpRpcStatus);
    }
    if (out.unauthStatus !== 401 || out.toolsEndpointStatus !== 200) {
      process.exitCode = 1;
    }
  });

program
  .command("cleanup:test-brands")
  .description("Audit or remove QA test brands (dry-run by default; NEVER touches atwr-fkhama-alshrq)")
  .option("--execute", "Actually delete matched test brands", false)
  .action(async (cmdOpts) => {
    const opts = program.opts();
    const res = await fetchJson(`${opts.baseUrl}/api/mcp/execute`, {
      method: "POST",
      headers: buildAuthHeaders(),
      body: JSON.stringify({ tool: "brand.list", arguments: { limit: 100 } }),
    });
    if (!res.ok) {
      console.error(`Failed (${res.status}):`, res.data);
      process.exitCode = 1;
      return;
    }
    const brands = res.data?.result?.brands || [];
    const testPattern = /^(qa[-_]|test[-_]|smoke[-_])/i;
    const candidates = brands.filter(
      (b) => b.slug !== "atwr-fkhama-alshrq" && (testPattern.test(b.slug || "") || testPattern.test(b.name || ""))
    );

    if (!cmdOpts.execute) {
      console.log(`Dry-run: found ${candidates.length} test brand(s). Pass --execute to delete.`);
      if (candidates.length > 0) console.table(candidates);
      return;
    }

    if (process.stdout.isTTY && !opts.json) {
      const ok = await p.confirm({ message: `Delete ${candidates.length} test brand(s)? (atwr-fkhama-alshrq is protected)` });
      if (!ok || p.isCancel(ok)) {
        p.cancel("Cancelled.");
        return;
      }
    }

    for (const c of candidates) {
      const del = await fetchJson(`${opts.baseUrl}/api/cloner/brands/${encodeURIComponent(c.slug || c.id)}`, {
        method: "DELETE",
        headers: buildAuthHeaders(),
      });
      console.log(`DELETE ${c.slug} -> HTTP ${del.status}`);
    }
  });

program.parseAsync(process.argv).catch((err) => {
  console.error(err);
  process.exit(1);
});
