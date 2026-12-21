import { readPersistentJson, savePersistentJson } from './persistentStorage';
import { areBrandIdsEquivalent } from './brandIdentityNormalizer';
import { classifyBrandArchetype, getCanonicalAppUrl } from './appArchetypeClassifier';

export interface SeoAuditResult {
  brandId: string;
  brandName: string;
  canonicalUrl: string;
  sitemapUrl: string;
  ga4MeasurementId: string | null;
  gscVerified: boolean;
  metaPixelId: string | null;
  tiktokPixelId: string | null;
  snapchatPixelId: string | null;
  seoScore: number;
  checks: Array<{ key: string; labelAr: string; ok: boolean; detail: string }>;
  recommendationsAr: string[];
  gscQueries?: Array<{ query: string; clicks: number; impressions: number; ctr: number; position: number }>;
  auditedAt: string;
}

async function resolveBrand(brandId: string): Promise<any | null> {
  const { getUnifiedGrowthBrands } = await import('./obsidianVaultService');
  const unified = getUnifiedGrowthBrands();
  return (
    unified.find(
      (b: any) =>
        areBrandIdsEquivalent(b?.id || '', brandId) ||
        areBrandIdsEquivalent(b?.slug || '', brandId) ||
        String(b?.name || '').trim() === String(brandId || '').trim()
    ) || null
  );
}

/**
 * Audits a brand's canonical storefront/booking app for SEO, GA4, Pixels,
 * sitemap readiness, and (when GOOGLE_SEARCH_CONSOLE_TOKEN is configured)
 * pulls live Google Search Console performance queries to generate optimization tips.
 */
export async function runGoogleSeoAndGa4Audit(brandId: string): Promise<SeoAuditResult> {
  const brand = await resolveBrand(brandId);
  if (!brand) {
    throw new Error(`البراند (${brandId}) غير موجود لفحص SEO و GA4`);
  }

  const appTemplate = classifyBrandArchetype(brand);
  const slug = String(brand.slug || brand.id || '').trim();
  const canonicalUrl = getCanonicalAppUrl(slug, appTemplate);
  const baseOrigin = canonicalUrl.replace(/^(https?:\/\/[^/]+).*$/, '$1');
  const sitemapUrl = `${baseOrigin}/sitemap.xml`;

  const ga4Id = String(brand.gaMeasurementId || process.env.DEFAULT_GA4_MEASUREMENT_ID || '').trim() || null;
  const metaPixelId = String(brand.metaPixelId || '').trim() || null;
  const tiktokPixelId = String(brand.tiktokPixelId || '').trim() || null;
  const snapchatPixelId = String(brand.snapchatPixelId || '').trim() || null;
  const gscToken = String(brand.gscAccessToken || process.env.GOOGLE_SEARCH_CONSOLE_TOKEN || '').trim();
  const gscVerified = Boolean(brand.gscVerified || brand.googleSiteVerification);

  const catalogCount = Array.isArray(brand.productsCatalog) ? brand.productsCatalog.length : 0;
  const hasLogo = Boolean(String(brand.logoUrl || brand.logo || '').trim());
  const hasIntro = String(brand.directKnowledge || brand.slogan || '').trim().length >= 30;

  const checks = [
    { key: 'canonical_url', labelAr: 'الرابط الأساسي المخصص للتطبيق', ok: /^https?:\/\//i.test(canonicalUrl), detail: canonicalUrl },
    { key: 'brand_logo', labelAr: 'شعار البراند وأيقونة التاب (Favicon)', ok: hasLogo, detail: hasLogo ? 'مفعّل' : 'مفقود — أضف شعار البراند' },
    { key: 'seo_intro', labelAr: 'وصف تعريفي نظيف للـ Meta Description', ok: hasIntro, detail: hasIntro ? 'جاهز لمحركات البحث' : 'قصير أو مفقود' },
    { key: 'catalog_depth', labelAr: 'كتالوج خدمات/منتجات مفهرس (Structured Data)', ok: catalogCount >= 5, detail: `${catalogCount} خدمة/منتج` },
    { key: 'ga4', labelAr: 'ربط Google Analytics 4 (GA4)', ok: Boolean(ga4Id), detail: ga4Id || 'غير مربوط بعد — أضف Measurement ID' },
    { key: 'gsc', labelAr: 'توثيق Google Search Console (GSC)', ok: gscVerified, detail: gscVerified ? 'موثّق' : 'بانتظار توثيق DNS أو Meta Tag' },
    { key: 'pixels', labelAr: 'تتبع البيكسل (Meta / TikTok / Snap)', ok: Boolean(metaPixelId || tiktokPixelId || snapchatPixelId), detail: metaPixelId ? `Meta: ${metaPixelId}` : 'جاهز للربط' },
  ];

  const seoScore = Math.round((checks.filter((c) => c.ok).length / checks.length) * 100);

  let gscQueries: SeoAuditResult['gscQueries'] = undefined;
  if (gscToken) {
    try {
      const endDate = new Date().toISOString().slice(0, 10);
      const startDate = new Date(Date.now() - 28 * 86400_000).toISOString().slice(0, 10);
      const apiUrl = `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(baseOrigin + '/')}/searchAnalytics/query`;
      const resp = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${gscToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ startDate, endDate, dimensions: ['query'], rowLimit: 10 }),
        signal: AbortSignal.timeout(8000),
      });
      if (resp.ok) {
        const data: any = await resp.json();
        if (Array.isArray(data?.rows)) {
          gscQueries = data.rows.map((r: any) => ({
            query: String(r.keys?.[0] || ''),
            clicks: Number(r.clicks || 0),
            impressions: Number(r.impressions || 0),
            ctr: Number(((r.ctr || 0) * 100).toFixed(2)),
            position: Number((r.position || 0).toFixed(1)),
          }));
        }
      }
    } catch {}
  }

  const recommendationsAr: string[] = [];
  if (!ga4Id) {
    recommendationsAr.push(`أضف معرّف Google Analytics 4 (G-XXXXXXXXXX) لـ ${brand.name} لتفعيل تتبع الزوار والحجوزات من اليوم الأول.`);
  }
  if (!gscVerified) {
    recommendationsAr.push(`أضف وسم google-site-verification ثم اضغط إرسال Sitemap (${sitemapUrl}) داخل Google Search Console.`);
  }
  if (!metaPixelId) {
    recommendationsAr.push('اربط Meta Pixel ID لتغذية حملات التحويل للتطبيق وإعادة الاستهداف (Retargeting).');
  }
  if (catalogCount < 10) {
    recommendationsAr.push('وسّع صفحات الكتالوج بـ 10 خدمات/منتجات على الأقل بأسماء بحثية واضحة لرفع الظهور المجاني.');
  }
  if (gscQueries && gscQueries.length > 0) {
    const opp = gscQueries.find((q) => q.impressions >= 20 && q.ctr < 3);
    if (opp) {
      recommendationsAr.push(`فرصة سريعة من GSC: كلمة «${opp.query}» حققت ${opp.impressions} ظهور بنسبة نقر ${opp.ctr}% فقط — أضفها في العنوان والوصف لرفع الزيارات مجاناً.`);
    }
  } else {
    recommendationsAr.push(`أنشئ محتوى أسبوعياً (مقال/منشور) يستهدف كلمات "${brand.businessType || 'الخدمات'} + المدينة" لتسريع الأرشفة خلال الأسبوع المجاني.`);
  }

  const result: SeoAuditResult = {
    brandId: brand.id,
    brandName: brand.name,
    canonicalUrl,
    sitemapUrl,
    ga4MeasurementId: ga4Id,
    gscVerified,
    metaPixelId,
    tiktokPixelId,
    snapchatPixelId,
    seoScore,
    checks,
    recommendationsAr,
    gscQueries,
    auditedAt: new Date().toISOString(),
  };

  try {
    const all = readPersistentJson<Record<string, SeoAuditResult>>('seo_audits.json', {}) || {};
    all[brand.id] = result;
    savePersistentJson('t2_seo_audits', 'seo_audits.json', all);
  } catch {}

  return result;
}

/**
 * Submits the brand's sitemap to Google Search Console API when authenticated;
 * otherwise returns the exact sitemap URL & verification instructions.
 */
export async function submitSitemapToSearchConsole(brandId: string): Promise<{
  ok: boolean;
  submittedLive: boolean;
  sitemapUrl: string;
  message: string;
}> {
  const brand = await resolveBrand(brandId);
  if (!brand) {
    throw new Error(`البراند (${brandId}) غير موجود`);
  }
  const canonicalUrl = getCanonicalAppUrl(String(brand.slug || brand.id || ''), classifyBrandArchetype(brand));
  const baseOrigin = canonicalUrl.replace(/^(https?:\/\/[^/]+).*$/, '$1');
  const sitemapUrl = `${baseOrigin}/sitemap.xml`;
  const gscToken = String(brand.gscAccessToken || process.env.GOOGLE_SEARCH_CONSOLE_TOKEN || '').trim();

  if (!gscToken) {
    return {
      ok: true,
      submittedLive: false,
      sitemapUrl,
      message: `تم تجهيز رابط خريطة الموقع (${sitemapUrl}) بنجاح — للإرسال الآلي لـ Google Search Console أضف GOOGLE_SEARCH_CONSOLE_TOKEN أو اربط حساب Google OAuth للعميل.`,
    };
  }

  const endpoint = `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(baseOrigin + '/')}/sitemaps/${encodeURIComponent(sitemapUrl)}`;
  const resp = await fetch(endpoint, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${gscToken}` },
    signal: AbortSignal.timeout(8000),
  });
  if (!resp.ok) {
    const txt = await resp.text().catch(() => '');
    return {
      ok: false,
      submittedLive: false,
      sitemapUrl,
      message: `تعذر إرسال Sitemap (${resp.status}): ${txt.slice(0, 160)}`,
    };
  }
  return {
    ok: true,
    submittedLive: true,
    sitemapUrl,
    message: `✅ تم إرسال خريطة الموقع (${sitemapUrl}) بنجاح إلى Google Search Console!`,
  };
}
