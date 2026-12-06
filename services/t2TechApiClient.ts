/**
 * Client for T2 Tech — إدارة التقنية والتطوير والتشغيل (tech.t2os.app)
 * Handles template discovery & client app provisioning from Jarvis and Shadow Eye.
 */
const DEFAULT_T2_TECH_URL = 'https://tech.t2os.app';

export function getT2TechBaseUrl(): string {
  return (process.env.T2_TECH_URL || process.env.T2_TECH_API_URL || DEFAULT_T2_TECH_URL).replace(/\/+$/, '');
}

export async function provisionViaT2Tech(payload: {
  brandName: string;
  slug?: string;
  industry?: string;
  templateId?: string;
  primaryColor?: string;
  phone?: string;
  mode?: 'trial' | 'pro';
}) {
  const baseUrl = getT2TechBaseUrl();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const secret = process.env.T2_TECH_API_SECRET || process.env.ADMIN_API_SECRET || '';
  if (secret) headers['x-tech-secret'] = secret;

  const controller = new AbortController();
  const tid = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(`${baseUrl}/api/tech/provision`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.ok) {
      throw new Error(data?.error || `T2 Tech HTTP ${res.status}`);
    }
    return data;
  } finally {
    clearTimeout(tid);
  }
}

export const t2TechApi = {
  getBaseUrl: getT2TechBaseUrl,
  buildTechEmbedUrl: (brandId = '') =>
    `${getT2TechBaseUrl()}/?embed=1${brandId ? `&brandId=${encodeURIComponent(brandId)}` : ''}`,
  buildTechFullUrl: (brandId = '') =>
    `${getT2TechBaseUrl()}/${brandId ? `?brandId=${encodeURIComponent(brandId)}` : ''}`,
  provisionApp: provisionViaT2Tech,
};
