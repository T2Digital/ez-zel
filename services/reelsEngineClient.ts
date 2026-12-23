/**
 * REST client for Universal Reels Engine v5.0 (Coolify microservice)
 * Produces 1080x1920 Arabic frosted-glass Reels from raw mobile footage + brand media library assets.
 */

export function getReelsEngineBaseUrl(): string {
  return String(
    process.env.REELS_ENGINE_URL || "http://kaggdk6n7yds3jvoo5puwduv.2.29.187.138.sslip.io"
  )
    .trim()
    .replace(/\/+$/, "");
}

export function getReelsAuthHeaders(): Record<string, string> {
  const key = String(process.env.REELS_API_KEY || "").trim();
  return key ? { "x-api-key": key } : {};
}

function getReelsHeaders(): Record<string, string> {
  return getReelsAuthHeaders();
}

export async function checkReelsEngineHealth(): Promise<{
  configured: boolean;
  ok: boolean;
  engine?: string;
  ffmpeg?: boolean;
  error?: string;
}> {
  const base = getReelsEngineBaseUrl();
  if (!base) return { configured: false, ok: false, error: "REELS_ENGINE_URL not configured" };
  try {
    const res = await fetch(`${base}/api/health`, { signal: AbortSignal.timeout(6000) });
    const data: any = await res.json().catch(() => ({}));
    return { configured: true, ok: res.ok && data?.status === "ok", engine: data?.engine, ffmpeg: data?.ffmpeg };
  } catch (err: any) {
    return { configured: true, ok: false, error: err?.message || "Reels engine unreachable" };
  }
}

export async function enqueueBrandReelRender(params: {
  videoUrl: string;
  brand: {
    id: string;
    industry?: string;
    name_ar: string;
    subtitle_ar?: string;
    feature_ar?: string;
    address_ar?: string;
    phone?: string;
    cta_text?: string;
    theme?: string;
    music_style?: string;
  };
  logoUrl?: string;
  outroBgUrl?: string;
  beforeUrl?: string;
  afterUrl?: string;
  wipeStart?: number;
  wipeEnd?: number;
  hookTag?: string;
  hookLine1?: string;
  hookLine2?: string;
  segments?: Array<{ start: number; end: number; text: string; highlight?: string }>;
  musicStyle?: string;
  sfxEnabled?: boolean;
}): Promise<{ ok: boolean; jobId?: string; statusUrl?: string; error?: string }> {
  const base = getReelsEngineBaseUrl();
  if (!base) return { ok: false, error: "REELS_ENGINE_URL is not configured in Coolify yet." };

  const form = new FormData();
  form.set("video_url", params.videoUrl);
  form.set(
    "brand_json",
    JSON.stringify({
      id: params.brand.id,
      industry: params.brand.industry || "general",
      name_ar: params.brand.name_ar,
      subtitle_ar: params.brand.subtitle_ar || "",
      feature_ar: params.brand.feature_ar || "",
      address_ar: params.brand.address_ar || "",
      phone: params.brand.phone || "",
      cta_text: params.brand.cta_text || "احجز الآن",
      theme: params.brand.theme || "obsidian_gold",
      music_style: params.musicStyle || params.brand.music_style || "luxury_ambient",
    })
  );
  if (params.logoUrl) form.set("logo_url", params.logoUrl);
  if (params.outroBgUrl) form.set("outro_bg_url", params.outroBgUrl);
  if (params.beforeUrl) form.set("before_url", params.beforeUrl);
  if (params.afterUrl) form.set("after_url", params.afterUrl);
  if (params.wipeStart !== undefined) form.set("wipe_start", String(params.wipeStart));
  if (params.wipeEnd !== undefined) form.set("wipe_end", String(params.wipeEnd));
  if (params.hookTag) form.set("hook_tag", params.hookTag);
  if (params.hookLine1) form.set("hook_line1", params.hookLine1);
  if (params.hookLine2) form.set("hook_line2", params.hookLine2);
  if (params.segments) form.set("segments_json", JSON.stringify(params.segments));
  form.set("music_style", params.musicStyle || "luxury_ambient");
  form.set("sfx_enabled", String(params.sfxEnabled !== false));

  try {
    const res = await fetch(`${base}/api/render`, {
      method: "POST",
      headers: getReelsHeaders(),
      body: form,
      signal: AbortSignal.timeout(30000),
    });
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: data?.detail || data?.error || `HTTP ${res.status}` };
    return {
      ok: true,
      jobId: data.job_id,
      statusUrl: data.status_url ? `${base}${data.status_url}` : undefined,
    };
  } catch (err: any) {
    return { ok: false, error: err?.message || "Failed calling reels engine" };
  }
}

export async function getReelsJobStatus(jobId: string): Promise<any> {
  const base = getReelsEngineBaseUrl();
  if (!base) return { ok: false, error: "REELS_ENGINE_URL not configured" };
  const res = await fetch(`${base}/api/status/${encodeURIComponent(jobId)}`, {
    headers: getReelsHeaders(),
    signal: AbortSignal.timeout(10000),
  });
  return res.json();
}
