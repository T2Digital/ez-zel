/**
 * Automated Custom Domain Lifecycle Service (Cloudflare + Vercel)
 * For paid Growth Scale (20,000 EGP) & Sovereign (50,000 EGP) subscriptions:
 * - Domain stays attached directly while the subscription is active
 * - Auto-detaches from the tenant's Vercel project upon non-renewal/expiration
 * Safe dry-run status returned whenever CLOUDFLARE_API_TOKEN / VERCEL_TOKEN are missing.
 */

export interface DomainProvisionResult {
  ok: boolean;
  mode: "live" | "dry_run_missing_env";
  domain: string;
  missingEnv: string[];
  action: "attach" | "detach" | "check";
  details?: any;
  error?: string;
}

function normalizeDomain(raw: string): string {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "")
    .replace(/[^a-z0-9.-]/g, "");
}

function getDomainEnv() {
  const cfToken = String(process.env.CLOUDFLARE_API_TOKEN || "").trim();
  const cfAccountId = String(process.env.CLOUDFLARE_ACCOUNT_ID || "").trim();
  const vercelToken = String(process.env.VERCEL_TOKEN || "").trim();
  const missingEnv: string[] = [];
  if (!cfToken) missingEnv.push("CLOUDFLARE_API_TOKEN");
  if (!vercelToken) missingEnv.push("VERCEL_TOKEN");
  return { cfToken, cfAccountId, vercelToken, missingEnv };
}

export async function attachSubscriptionDomain(params: {
  domain: string;
  vercelProjectId: string;
  planId: string;
}): Promise<DomainProvisionResult> {
  const domain = normalizeDomain(params.domain);
  const { vercelToken, missingEnv } = getDomainEnv();
  if (!domain || !domain.includes(".")) {
    return { ok: false, mode: "dry_run_missing_env", domain, missingEnv, action: "attach", error: "Invalid domain name" };
  }
  const eligible = ["enterprise_20000", "tier_20000", "sovereign_50000", "tier_50000"].includes(
    String(params.planId || "").toLowerCase()
  );
  if (!eligible) {
    return {
      ok: false,
      mode: "dry_run_missing_env",
      domain,
      missingEnv,
      action: "attach",
      error: "Custom .com domain is included starting from the 20,000 EGP and 50,000 EGP plans.",
    };
  }
  if (!vercelToken) {
    return {
      ok: true,
      mode: "dry_run_missing_env",
      domain,
      missingEnv,
      action: "attach",
      details: { message: "Prepared for automatic attachment once CLOUDFLARE_API_TOKEN and VERCEL_TOKEN are added to Coolify." },
    };
  }

  try {
    const res = await fetch(`https://api.vercel.com/v10/projects/${encodeURIComponent(params.vercelProjectId)}/domains`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${vercelToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ name: domain }),
      signal: AbortSignal.timeout(15000),
    });
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, mode: "live", domain, missingEnv, action: "attach", error: data?.error?.message || `Vercel HTTP ${res.status}` };
    }
    return { ok: true, mode: "live", domain, missingEnv, action: "attach", details: data };
  } catch (err: any) {
    return { ok: false, mode: "live", domain, missingEnv, action: "attach", error: err?.message || "Attach failed" };
  }
}

export async function detachExpiredSubscriptionDomain(params: {
  domain: string;
  vercelProjectId: string;
}): Promise<DomainProvisionResult> {
  const domain = normalizeDomain(params.domain);
  const { vercelToken, missingEnv } = getDomainEnv();
  if (!vercelToken) {
    return {
      ok: true,
      mode: "dry_run_missing_env",
      domain,
      missingEnv,
      action: "detach",
      details: { message: "Will auto-detach from Vercel upon non-renewal once VERCEL_TOKEN is configured." },
    };
  }

  try {
    const res = await fetch(
      `https://api.vercel.com/v9/projects/${encodeURIComponent(params.vercelProjectId)}/domains/${encodeURIComponent(domain)}`,
      {
        method: "DELETE",
        headers: { Authorization: `Bearer ${vercelToken}` },
        signal: AbortSignal.timeout(15000),
      }
    );
    const data: any = await res.json().catch(() => ({}));
    return { ok: res.ok, mode: "live", domain, missingEnv, action: "detach", details: data };
  } catch (err: any) {
    return { ok: false, mode: "live", domain, missingEnv, action: "detach", error: err?.message || "Detach failed" };
  }
}
