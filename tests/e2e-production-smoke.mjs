import "dotenv/config";
import fs from "fs";
import os from "os";
import path from "path";
import assert from "node:assert/strict";
import { spawn } from "child_process";

const BASE_URL = (process.env.E2E_BASE_URL || "https://t2os.app").replace(/\/+$/, "");

function findChromeBinary() {
  const candidates = [
    process.env.CHROME_PATH,
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return "";
}

async function runLayerAApiAndLiveWs() {
  console.log(`\n[Layer A] Probing API, Security & Gemini 3.8 Live WebSocket on ${BASE_URL}...`);
  const urls = [
    `${BASE_URL}/`,
    `${BASE_URL}/api/health`,
    "https://studio.t2os.app/",
    "https://sales.t2os.app/",
    "https://store.t2os.app/",
    "https://book.t2os.app/",
  ];
  for (const u of urls) {
    const r = await fetch(u, { redirect: "follow", signal: AbortSignal.timeout(10000) });
    assert.equal(r.status, 200, `Expected HTTP 200 on ${u}, got ${r.status}`);
    assert.ok(r.headers.get("strict-transport-security"), `Expected HSTS header on ${u}`);
    if (u.endsWith("/api/health")) {
      const h = await r.json();
      assert.equal(h?.ok, true, "/api/health must return ok: true");
    }
    console.log(`  ✓ GET ${u} -> 200 (HSTS)`);
  }

  const statusRes = await fetch(`${BASE_URL}/api/status`, { signal: AbortSignal.timeout(8000) });
  assert.equal(statusRes.status, 401, "Unauthenticated /api/status must return 401");
  console.log("  ✓ GET /api/status (unauth) -> 401");

  const tradingUnauthRes = await fetch(`${BASE_URL}/api/trading/analyze?symbol=BTCUSDT`, { signal: AbortSignal.timeout(8000) });
  assert.ok(
    tradingUnauthRes.status === 401 || tradingUnauthRes.status === 403,
    `Unauthenticated /api/trading/analyze must return 401 or 403, got ${tradingUnauthRes.status}`
  );
  console.log(`  ✓ GET /api/trading/analyze (unauth) -> ${tradingUnauthRes.status} (admin-only gate verified)`);

  const wsBase = BASE_URL.replace(/^http/i, "ws");
  const unauthOutcome = await new Promise((resolve) => {
    const ws0 = new WebSocket(`${wsBase}/api/gemini/live`);
    const timer = setTimeout(() => resolve("timeout"), 6000);
    ws0.addEventListener("error", () => { clearTimeout(timer); resolve("rejected"); });
    ws0.addEventListener("close", (ev) => { clearTimeout(timer); resolve(`closed_${ev.code}`); });
    ws0.addEventListener("open", () => { clearTimeout(timer); try { ws0.close(); } catch {} resolve("unexpected_open"); });
  });
  assert.notEqual(unauthOutcome, "unexpected_open", "Unauthenticated /api/gemini/live WebSocket must be rejected");
  console.log(`  ✓ WS ${wsBase}/api/gemini/live (unauth) -> ${unauthOutcome}`);

  const tokRes = await fetch(`${BASE_URL}/api/gemini/live-token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: BASE_URL,
      Referer: `${BASE_URL}/chat`,
    },
    body: JSON.stringify({ brandName: "Clean Master" }),
    signal: AbortSignal.timeout(10000),
  });
  assert.equal(tokRes.status, 200, `POST /api/gemini/live-token failed with ${tokRes.status}`);
  const tokJson = await tokRes.json();
  assert.ok(tokJson?.ok && tokJson?.ticket, "live-token must issue a signed ticket");

  const wsMetrics = await new Promise((resolve) => {
    const metrics = { connected: false, audioChunks: 0, transcripts: [], resumptionHandle: "", turnComplete: false, errors: [] };
    const ws = new WebSocket(
      `${wsBase}/api/gemini/live?ticket=${encodeURIComponent(tokJson.ticket)}&voice=male&brandName=Clean+Master`
    );
    const t = setTimeout(() => { try { ws.close(); } catch {} resolve(metrics); }, 20000);
    ws.addEventListener("message", (ev) => {
      try {
        const msg = JSON.parse(String(ev.data));
        if (msg.status === "connected") {
          metrics.connected = true;
          ws.send(JSON.stringify({ text: "قول مرحبا بس" }));
        }
        if (msg.sessionResumptionHandle) metrics.resumptionHandle = msg.sessionResumptionHandle;
        if (msg.audio) metrics.audioChunks++;
        if (msg.outputTranscript) metrics.transcripts.push(msg.outputTranscript);
        if (msg.error) metrics.errors.push(msg.error);
        if (msg.turnComplete) {
          metrics.turnComplete = true;
          clearTimeout(t);
          setTimeout(() => { try { ws.close(); } catch {} resolve(metrics); }, 250);
        }
      } catch {}
    });
    ws.addEventListener("error", () => metrics.errors.push("ws_error"));
    ws.addEventListener("close", () => { clearTimeout(t); resolve(metrics); });
  });

  assert.equal(wsMetrics.connected, true, "Gemini Live WS must connect cleanly");
  assert.ok(wsMetrics.audioChunks > 0, `Expected audioChunks > 0, got ${wsMetrics.audioChunks}`);
  assert.equal(wsMetrics.turnComplete, true, "Gemini Live turn must complete cleanly");
  assert.equal(wsMetrics.errors.length, 0, `Unexpected WS errors: ${wsMetrics.errors.join("; ")}`);
  console.log(
    `  ✓ WS Gemini 3.8 Live -> connected=${wsMetrics.connected}, audioChunks=${wsMetrics.audioChunks}, resumptionHandle=${Boolean(wsMetrics.resumptionHandle)}, turnComplete=${wsMetrics.turnComplete}`
  );
}

async function launchCdpSession() {
  const bin = findChromeBinary();
  assert.ok(bin, "No Chromium/Edge binary found for headless E2E");
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "t2os-e2e-"));
  const proc = spawn(
    bin,
    ["--headless=new", "--remote-debugging-port=0", "--disable-gpu", "--no-sandbox", `--user-data-dir=${userDataDir}`, "about:blank"],
    { stdio: ["ignore", "pipe", "pipe"] }
  );

  const wsEndpoint = await new Promise((resolve, reject) => {
    let stderr = "";
    const timer = setTimeout(() => reject(new Error(`Timeout waiting for DevTools WebSocket: ${stderr}`)), 12000);
    proc.stderr.on("data", (d) => {
      stderr += d.toString();
      const m = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) {
        clearTimeout(timer);
        resolve(m[1]);
      }
    });
    proc.on("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`Browser exited early with code ${code}: ${stderr}`));
    });
  });

  const browserWs = new WebSocket(wsEndpoint);
  await new Promise((res, rej) => {
    browserWs.addEventListener("open", res, { once: true });
    browserWs.addEventListener("error", rej, { once: true });
  });

  let nextId = 1;
  const pending = new Map();
  const listeners = new Map();
  browserWs.addEventListener("message", (ev) => {
    const msg = JSON.parse(String(ev.data));
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
      else resolve(msg.result);
    } else if (msg.method && listeners.has(msg.method)) {
      for (const fn of listeners.get(msg.method)) fn(msg.params, msg.sessionId);
    }
  });

  const cdp = (method, params = {}, sessionId = undefined) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      pending.set(id, { resolve, reject });
      const payload = sessionId ? { id, method, params, sessionId } : { id, method, params };
      browserWs.send(JSON.stringify(payload));
    });

  const onEvent = (method, fn) => {
    if (!listeners.has(method)) listeners.set(method, []);
    listeners.get(method).push(fn);
  };

  const { targetInfos } = await cdp("Target.getTargets");
  const pageTarget = targetInfos.find((t) => t.type === "page") || targetInfos[0];
  const { sessionId } = await cdp("Target.attachToTarget", { targetId: pageTarget.targetId, flatten: true });
  await cdp("Page.enable", {}, sessionId);
  await cdp("Runtime.enable", {}, sessionId);
  await cdp("Network.enable", {}, sessionId);

  const evalJs = async (expression) => {
    const res = await cdp("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }, sessionId);
    if (res?.exceptionDetails) {
      throw new Error(`Eval exception: ${res.exceptionDetails.text || JSON.stringify(res.exceptionDetails)}`);
    }
    return res?.result?.value;
  };

  const waitFor = async (predicateExpr, timeoutMs = 15000) => {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const val = await evalJs(predicateExpr);
      if (val) return val;
      await new Promise((r) => setTimeout(r, 250));
    }
    throw new Error(`Timeout after ${timeoutMs}ms waiting for: ${predicateExpr}`);
  };

  const cleanup = async () => {
    try { browserWs.close(); } catch {}
    try { proc.kill("SIGKILL"); } catch {}
    await new Promise((r) => setTimeout(r, 300));
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
  };

  return { cdp, sessionId, onEvent, evalJs, waitFor, cleanup };
}

async function runLayerBHeadlessBrowserE2E() {
  console.log(`\n[Layer B] Running headless Chromium CDP checks (Desktop 1280x800 + Mobile 390x844)...`);
  const session = await launchCdpSession();
  const { cdp, sessionId, onEvent, evalJs, waitFor, cleanup } = session;

  const exceptions = [];
  const httpErrors = [];

  onEvent("Runtime.exceptionThrown", (params) => {
    exceptions.push(params?.exceptionDetails?.exception?.description || params?.exceptionDetails?.text || "Runtime exception");
  });
  onEvent("Network.responseReceived", (params) => {
    const url = String(params?.response?.url || "");
    const status = Number(params?.response?.status || 0);
    if (url.startsWith(BASE_URL) && status >= 400 && !url.includes("/api/status")) {
      httpErrors.push(`${status} ${url}`);
    }
  });

  try {
    await cdp("Emulation.setDeviceMetricsOverride", { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false }, sessionId);
    await cdp("Page.navigate", { url: `${BASE_URL}/` }, sessionId);

    // 1. Desktop main Jarvis load + clean CTA + zero (SSO)/(550)
    await waitFor(`Array.from(document.querySelectorAll('button')).some(b => (b.innerText || '').includes('تجهيز براندك الآن'))`, 25000);
    const badButtons = await evalJs(`Array.from(document.querySelectorAll('button')).map(b => b.innerText).filter(t => t.includes('(SSO)') || t.includes('(550)'))`);
    assert.deepEqual(badButtons, [], `Found forbidden (SSO)/(550) button labels: ${JSON.stringify(badButtons)}`);
    console.log("  ✓ Desktop 1280x800 main Jarvis loaded cleanly, zero (SSO)/(550) labels");

    // 2. Open "تجهيز براندك الآن" + Email Auth toggle
    await evalJs(`Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('تجهيز براندك الآن'))?.click()`);
    await waitFor(`document.body.innerText.includes('مصنع بناء وتوليد التطبيقات الذكي')`, 12000);
    const hasStuckLogin = await evalJs(`document.body.innerText.includes('جاري تسجيل الدخول')`);
    assert.equal(hasStuckLogin, false, "Onboarding modal must NOT be stuck on 'جاري تسجيل الدخول'");

    const hasAuthOptions = await evalJs(
      `document.body.innerText.includes('تسجيل بـ Google') && document.body.innerText.includes('أو التسجيل بالإيميل')`
    );
    assert.equal(hasAuthOptions, true, "Onboarding modal must display both Google and inline Email options");

    await evalJs(`Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('أو التسجيل بالإيميل'))?.click()`);
    await waitFor(`Boolean(document.querySelector('input[type="password"]')) && Boolean(document.querySelector('input[placeholder*="@"]'))`, 5000);
    console.log("  ✓ Onboarding opens immediately with Google + inline Email/Password inputs");

    // 3. Invalid phone form preservation & inline validation error check
    const fillRes = await evalJs(`(() => {
      const inputs = Array.from(document.querySelectorAll('input'));
      const brandInput = inputs.find(i => (i.placeholder || '').includes('الكلين') || (i.placeholder || '').includes('مثال') || i.closest('div')?.innerText?.includes('اسم البراند'));
      const phoneInput = inputs.find(i => (i.placeholder || '').includes('010') || i.closest('div')?.innerText?.includes('الموبايل') || i.type === 'tel');
      if (!brandInput || !phoneInput) return { ok: false, count: inputs.length };
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      setter.call(brandInput, 'متجر الاختبار');
      brandInput.dispatchEvent(new Event('input', { bubbles: true }));
      setter.call(phoneInput, '1234');
      phoneInput.dispatchEvent(new Event('input', { bubbles: true }));
      return { ok: true };
    })()`);
    assert.equal(fillRes?.ok, true, "Failed to locate brand and phone inputs in onboarding modal");

    await evalJs(`Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('بناء وتشغيل'))?.click()`);
    await waitFor(`document.body.innerText.includes('10 أرقام على الأقل')`, 5000);

    const preserved = await evalJs(`(() => {
      const vals = Array.from(document.querySelectorAll('input')).map(i => i.value);
      return vals.includes('متجر الاختبار') && vals.includes('1234') && document.body.innerText.includes('2. القطاع');
    })()`);
    assert.equal(preserved, true, "Onboarding form must preserve inputs and stay on Step 2 after validation error");
    console.log("  ✓ Form validation rejects invalid phone without clearing inputs or resetting step");

    // 4. Unified Always-On Live Voice Dock check on clean reload (zero legacy dual-mode toggles)
    await cdp("Page.navigate", { url: `${BASE_URL}/` }, sessionId);
    await waitFor(`((document.body && document.body.innerText) || '').includes('قل «يا جارفس»') || ((document.body && document.body.innerText) || '').includes('اضغط النواة فوق للتحدث') || Array.from(document.querySelectorAll('button')).some(b => (b.innerText || '').includes('مستعد للنداء') || (b.innerText || '').includes('تحدث'))`, 20000);
    const hasLegacyDualToggles = await evalJs(`Array.from(document.querySelectorAll('button')).some(b => (b.innerText || '').includes('صوت تقليدي') || (b.innerText || '').includes('نداء يا جارفس'))`);
    assert.equal(hasLegacyDualToggles, false, "Unified voice dock must not show legacy 'صوت تقليدي' or 'نداء يا جارفس' toggles");
    console.log("  ✓ Unified always-on live voice HUD active with zero legacy dual-mode toggles");

    // 5. /pricing route check (zero legacy standalone 2,500 tier)
    await cdp("Page.navigate", { url: `${BASE_URL}/pricing` }, sessionId);
    await waitFor(`((document.body && document.body.innerText) || '').includes('5,000') || ((document.body && document.body.innerText) || '').includes('5000')`, 15000);
    const hasLegacy2500Tier = await evalJs(`/باقة[^\\n]{0,30}2,500\\s*ج\\.م/.test((document.body && document.body.innerText) || '')`);
    assert.equal(hasLegacy2500Tier, false, "/pricing must not show deprecated standalone 2,500 pricing tier");
    console.log("  ✓ /pricing loads cleanly with unified 5,000+ pricing (zero legacy 2,500 tier)");

    // 6. Mobile 390x844 overflow check
    await cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }, sessionId);
    await cdp("Page.navigate", { url: `${BASE_URL}/` }, sessionId);
    await waitFor(`Array.from(document.querySelectorAll('button')).some(b => (b.innerText || '').includes('تجهيز براندك الآن'))`, 20000);
    const overflow = await evalJs(`document.documentElement.scrollWidth - window.innerWidth`);
    assert.ok(overflow <= 6, `Mobile 390x844 horizontal overflow too large: ${overflow}px`);
    console.log(`  ✓ Mobile 390x844 zero horizontal overflow (delta=${overflow}px)`);

    assert.deepEqual(exceptions, [], `Runtime JS exceptions observed: ${exceptions.join("; ")}`);
    assert.deepEqual(httpErrors, [], `HTTP >= 400 asset/API failures observed: ${httpErrors.join("; ")}`);
  } finally {
    await cleanup();
  }
}

async function runLayerCAuthAndActivationGates() {
  console.log(`\n[Layer C] Probing Cloud Mind-Map, Client Isolation & Manual Receipt Activation Gates on ${BASE_URL}...`);

  const mmUnauth = await fetch(`${BASE_URL}/api/mindmap/notes`, { signal: AbortSignal.timeout(8000) });
  assert.equal(mmUnauth.status, 401, "Unauthenticated GET /api/mindmap/notes must return 401");
  console.log("  ✓ GET /api/mindmap/notes (unauth) -> 401");

  const clientBrandsUnauth = await fetch(`${BASE_URL}/api/client/my-brands`, { signal: AbortSignal.timeout(8000) });
  assert.ok(
    clientBrandsUnauth.status === 401 || clientBrandsUnauth.status === 403,
    `Unauthenticated GET /api/client/my-brands must return 401 or 403, got ${clientBrandsUnauth.status}`
  );
  console.log(`  ✓ GET /api/client/my-brands (unauth) -> ${clientBrandsUnauth.status}`);

  const subsUnauth = await fetch(`${BASE_URL}/api/payments/paymob/subscriptions`, { signal: AbortSignal.timeout(8000) });
  assert.ok(
    subsUnauth.status === 401 || subsUnauth.status === 403,
    `Unauthenticated GET /api/payments/paymob/subscriptions must return 401 or 403, got ${subsUnauth.status}`
  );
  console.log(`  ✓ GET /api/payments/paymob/subscriptions (unauth) -> ${subsUnauth.status}`);

  const decisionUnauth = await fetch(`${BASE_URL}/api/payments/manual-receipt/FAKE_ORDER/decision`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: BASE_URL },
    body: JSON.stringify({ decision: "approve" }),
    signal: AbortSignal.timeout(8000),
  });
  assert.ok(
    decisionUnauth.status === 401 || decisionUnauth.status === 403,
    `Unauthenticated manual-receipt decision must return 401 or 403, got ${decisionUnauth.status}`
  );
  console.log(`  ✓ POST /api/payments/manual-receipt/:id/decision (unauth) -> ${decisionUnauth.status}`);

  const invalidReceiptRes = await fetch(`${BASE_URL}/api/payments/manual-receipt`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: BASE_URL },
    body: JSON.stringify({ brandId: "smoke_test", amountEgp: 5000, proofImageUrl: "" }),
    signal: AbortSignal.timeout(8000),
  });
  assert.equal(invalidReceiptRes.status, 400, "Missing receipt proof must fail validation with 400");
  console.log("  ✓ POST /api/payments/manual-receipt rejects missing proof with 400");

  // ── Authenticated Client Sandbox E2E ──
  const clientEmail = String(process.env.E2E_TEST_CLIENT_EMAIL || "").trim();
  const clientPass = String(process.env.E2E_TEST_CLIENT_PASSWORD || "").trim();
  assert.ok(clientEmail && clientPass, "E2E_TEST_CLIENT_EMAIL and E2E_TEST_CLIENT_PASSWORD must be configured in .env for Authenticated Client E2E");

  const fbCfgPath = path.join(process.cwd(), "firebase-applet-config.json");
  const fbCfg = fs.existsSync(fbCfgPath) ? JSON.parse(fs.readFileSync(fbCfgPath, "utf8")) : {};
  const fbApiKey = String(process.env.FIREBASE_WEB_API_KEY || fbCfg.apiKey || "").trim();
  assert.ok(fbApiKey, "Firebase Web API Key must be available for Authenticated Client E2E login");

  const fbLoginRes = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(fbApiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: clientEmail, password: clientPass, returnSecureToken: true }),
      signal: AbortSignal.timeout(10000),
    }
  );
  assert.equal(fbLoginRes.status, 200, `Firebase client signInWithPassword must succeed (got ${fbLoginRes.status})`);
  const fbLoginJson = await fbLoginRes.json();
  const idToken = String(fbLoginJson?.idToken || "");
  assert.ok(idToken.length > 20, "Firebase login must return valid idToken");
  console.log(`  ✓ Firebase client login succeeded for ${clientEmail}`);

  const clientHeaders = {
    Authorization: `Bearer ${idToken}`,
    "Content-Type": "application/json",
    Origin: BASE_URL,
  };

  // 1) Isolated /api/client/my-brands returns ONLY sandbox tenant
  const myBrandsRes = await fetch(`${BASE_URL}/api/client/my-brands`, {
    headers: clientHeaders,
    signal: AbortSignal.timeout(10000),
  });
  assert.equal(myBrandsRes.status, 200, `Authenticated /api/client/my-brands must return 200 (got ${myBrandsRes.status})`);
  const myBrandsJson = await myBrandsRes.json();
  assert.equal(myBrandsJson?.ok, true, "/api/client/my-brands ok must be true");
  assert.equal(myBrandsJson?.brands?.length, 1, `Sandbox client must see exactly 1 isolated brand, saw ${myBrandsJson?.brands?.length}`);
  assert.equal(myBrandsJson?.brands?.[0]?.slug, "e2e-smoke-sandbox", "Sandbox client must receive e2e-smoke-sandbox tenant");
  const portalToken = String(myBrandsJson?.brands?.[0]?.portalToken || "");
  assert.ok(portalToken.length > 10, "Sandbox brand response must include signed portalToken");
  console.log("  ✓ GET /api/client/my-brands (client token) -> 1 isolated sandbox tenant + signed portalToken");

  // 2) Client token MUST be rejected with 401/403 on admin endpoints
  const adminProbes = [
    { name: "GET /api/payments/paymob/subscriptions", url: `${BASE_URL}/api/payments/paymob/subscriptions`, method: "GET" },
    { name: "POST /api/payments/manual-receipt/FAKE_ORDER/decision", url: `${BASE_URL}/api/payments/manual-receipt/FAKE_ORDER/decision`, method: "POST", body: JSON.stringify({ decision: "approve" }) },
    { name: "POST /api/trading/analyze", url: `${BASE_URL}/api/trading/analyze`, method: "POST", body: JSON.stringify({ symbol: "BTCUSDT", interval: "1h" }) },
  ];
  for (const probe of adminProbes) {
    const pr = await fetch(probe.url, {
      method: probe.method,
      headers: clientHeaders,
      ...(probe.body ? { body: probe.body } : {}),
      signal: AbortSignal.timeout(8000),
    });
    assert.ok(pr.status === 401 || pr.status === 403, `${probe.name} with client token must reject with 401/403 (got ${pr.status})`);
    console.log(`  ✓ ${probe.name} rejects non-admin client token (${pr.status})`);
  }

  // 3) PostgreSQL Cloud Mind-Map CRUD round-trip (POST -> GET -> PATCH -> DELETE)
  let createdNoteId = "";
  try {
    const createNoteRes = await fetch(`${BASE_URL}/api/mindmap/notes`, {
      method: "POST",
      headers: clientHeaders,
      body: JSON.stringify({ brandId: "e2e-smoke-sandbox", text: "E2E PG Smoke Note" }),
      signal: AbortSignal.timeout(10000),
    });
    assert.equal(createNoteRes.status, 201, `POST /api/mindmap/notes must return 201 (got ${createNoteRes.status})`);
    const createNoteJson = await createNoteRes.json();
    assert.equal(createNoteJson?.storage, "postgres", `POST /api/mindmap/notes must persist to PostgreSQL (got storage=${createNoteJson?.storage})`);
    createdNoteId = String(createNoteJson?.note?.id || "");
    assert.ok(createdNoteId, "POST /api/mindmap/notes must return note.id");

    const listNoteRes = await fetch(`${BASE_URL}/api/mindmap/notes?brandId=e2e-smoke-sandbox`, {
      headers: clientHeaders,
      signal: AbortSignal.timeout(10000),
    });
    assert.equal(listNoteRes.status, 200, "GET /api/mindmap/notes must return 200");
    const listNoteJson = await listNoteRes.json();
    assert.equal(listNoteJson?.storage, "postgres", `GET /api/mindmap/notes must read from PostgreSQL (got storage=${listNoteJson?.storage})`);
    assert.ok((listNoteJson?.notes || []).some((n) => n.id === createdNoteId), "Created note must appear in GET list");

    const patchNoteRes = await fetch(`${BASE_URL}/api/mindmap/notes/${encodeURIComponent(createdNoteId)}`, {
      method: "PATCH",
      headers: clientHeaders,
      body: JSON.stringify({ done: true }),
      signal: AbortSignal.timeout(10000),
    });
    assert.equal(patchNoteRes.status, 200, "PATCH /api/mindmap/notes/:id must return 200");
    const patchNoteJson = await patchNoteRes.json();
    assert.equal(patchNoteJson?.storage, "postgres", "PATCH must execute on PostgreSQL");
    assert.equal(patchNoteJson?.note?.done, true, "PATCH must toggle note.done to true");
  } finally {
    if (createdNoteId) {
      const delNoteRes = await fetch(`${BASE_URL}/api/mindmap/notes/${encodeURIComponent(createdNoteId)}`, {
        method: "DELETE",
        headers: clientHeaders,
        signal: AbortSignal.timeout(10000),
      });
      assert.equal(delNoteRes.status, 200, "DELETE cleanup /api/mindmap/notes/:id must return 200");
      const delNoteJson = await delNoteRes.json();
      assert.equal(delNoteJson?.storage, "postgres", "DELETE cleanup must execute on PostgreSQL");
    }
  }
  console.log("  ✓ Cloud Mind-Map CRUD (POST/GET/PATCH/DELETE) verified end-to-end on PostgreSQL");

  // 4) Cross-tenant Portal Token isolation check
  const ownPortalRes = await fetch(`${BASE_URL}/api/client-portal/e2e-smoke-sandbox?token=${encodeURIComponent(portalToken)}`, {
    signal: AbortSignal.timeout(10000),
  });
  assert.equal(ownPortalRes.status, 200, "Own sandbox portal request must return 200");
  const ownPortalJson = await ownPortalRes.json();
  assert.equal(ownPortalJson?.portalAuthValid, true, "Signed sandbox portalToken must grant portalAuthValid=true on e2e-smoke-sandbox");

  const crossPortalRes = await fetch(`${BASE_URL}/api/client-portal/clean_master?token=${encodeURIComponent(portalToken)}`, {
    signal: AbortSignal.timeout(10000),
  });
  assert.equal(crossPortalRes.status, 200, "Cross-tenant portal request must return public metadata 200 without write auth");
  const crossPortalJson = await crossPortalRes.json();
  assert.equal(crossPortalJson?.portalAuthValid, false, "Sandbox portalToken MUST fail cross-tenant verification on clean_master (portalAuthValid=false)");
  console.log("  ✓ Cross-tenant portalToken isolation verified (valid for e2e-smoke-sandbox, rejected for clean_master)");
}

async function main() {
  const start = Date.now();
  await runLayerAApiAndLiveWs();
  await runLayerBHeadlessBrowserE2E();
  await runLayerCAuthAndActivationGates();
  console.log(`\n✅ ALL PRODUCTION E2E SMOKE CHECKS PASSED in ${((Date.now() - start) / 1000).toFixed(1)}s`);
}

main().catch((err) => {
  console.error("\n❌ E2E SMOKE FAILED:", err?.stack || err);
  process.exit(1);
});
