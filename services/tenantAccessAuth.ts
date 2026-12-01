import crypto from "crypto";
import type { Request, Response } from "express";
import { verifyAdminRequest, parseCookies } from "./serverAdminAuth";
import { verifyClientPortalToken, verifyTenantToken } from "../routes/tenantErpRoutes";
import { areBrandIdsEquivalent } from "./brandIdentityNormalizer";

function safeSecretMatch(providedRaw: unknown, candidates: Array<string | undefined>): boolean {
  const provided = String(providedRaw || "").trim();
  if (!provided) return false;
  const hp = crypto.createHash("sha256").update(provided).digest();
  return candidates
    .map((c) => String(c || "").trim())
    .filter(Boolean)
    .some((expected) => {
      const he = crypto.createHash("sha256").update(expected).digest();
      return crypto.timingSafeEqual(hp, he);
    });
}

export function verifyServiceApiKey(req: Request): boolean {
  const provided =
    req.headers["x-api-key"] ||
    req.headers["x-t2-api-key"] ||
    req.headers["x-t2-secret"] ||
    req.headers["x-webhook-secret"] ||
    req.headers["x-admin-key"] ||
    req.headers["x-admin-secret"];
  return safeSecretMatch(provided, [
    process.env.T2_REMOTE_API_KEY,
    process.env.TITO_STUDIO_API_KEY,
    process.env.T2_AGENT_ADMIN_KEY,
    process.env.T2_WEBHOOK_SECRET,
    process.env.ADMIN_API_SECRET,
    process.env.ADMIN_SECRET_KEY,
  ]);
}

export async function verifyAdminOrBrandOwner(
  req: Request,
  explicitBrandKey?: string
): Promise<{ ok: boolean; isAdmin?: boolean; isService?: boolean; brandKey?: string; error?: string }> {
  const adminCheck = await verifyAdminRequest(req).catch(() => ({ ok: false }));
  if (adminCheck.ok) {
    return { ok: true, isAdmin: true };
  }

  if (verifyServiceApiKey(req)) {
    return { ok: true, isService: true };
  }

  const targetBrandKey = String(
    explicitBrandKey ||
      req.params?.id ||
      req.params?.idOrSlug ||
      req.params?.slug ||
      req.params?.brandId ||
      req.body?.brandId ||
      req.body?.clinicId ||
      req.body?.slug ||
      req.query?.brandId ||
      req.query?.slug ||
      ""
  ).trim();

  const authHeader = String(req.headers.authorization || "");
  const bearer = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  const cookies = parseCookies(req);
  const candidateTokens = [
    bearer,
    String(req.headers["x-portal-token"] || "").trim(),
    String(req.headers["x-tenant-token"] || "").trim(),
    String(req.query?.token || "").trim(),
    String(req.body?.portalToken || req.body?.token || "").trim(),
    cookies.t2os_client_token || "",
    cookies.t2os_tenant_token || "",
  ].filter(Boolean);

  for (const tok of candidateTokens) {
    if (targetBrandKey && verifyClientPortalToken(tok, targetBrandKey)) {
      return { ok: true, brandKey: targetBrandKey };
    }
    const decoded = verifyTenantToken(tok);
    if (decoded) {
      const tokenBrand = String(decoded.slug || decoded.brandId || "").trim();
      if (!targetBrandKey || (tokenBrand && areBrandIdsEquivalent(tokenBrand, targetBrandKey))) {
        return { ok: true, brandKey: tokenBrand || targetBrandKey };
      }
    }
  }

  return { ok: false, error: "Unauthorized: admin or verified brand owner token required" };
}

export async function requireAdminOrBrandOwner(
  req: Request,
  res: Response,
  next: (err?: any) => void
): Promise<void> {
  const check = await verifyAdminOrBrandOwner(req);
  if (!check.ok) {
    res.status(401).json({ ok: false, success: false, error: check.error || "Unauthorized" });
    return;
  }
  (req as any).t2Auth = check;
  next();
}

export async function requireAdminOrServiceKey(
  req: Request,
  res: Response,
  next: (err?: any) => void
): Promise<void> {
  if (verifyServiceApiKey(req)) {
    (req as any).t2Auth = { ok: true, isService: true };
    next();
    return;
  }
  const adminCheck = await verifyAdminRequest(req).catch(() => ({ ok: false }));
  if (!adminCheck.ok) {
    res.status(401).json({ ok: false, success: false, error: "Unauthorized: admin or service key required" });
    return;
  }
  (req as any).t2Auth = { ok: true, isAdmin: true };
  next();
}
