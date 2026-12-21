import { readPersistentJson, savePersistentJson } from './persistentStorage';

export type SaasPlanId =
  | 'trial_7d'
  | 'growth_6000'
  | 'starter_1750'
  | 'growth_5000'
  | 'pro_10000'
  | 'enterprise_20000'
  | 'sovereign_50000';

export interface SaasPlanSpec {
  id: SaasPlanId;
  nameAr: string;
  priceEgp: number;
  adsBudgetEgp: number; // 50% dedicated Meta/TikTok/Google ads budget
  systemFeeEgp: number; // 50% system, AI agent & studio production
  platformsCount: number; // Connected social/publishing platforms
  domainIncluded: boolean; // Direct .com domain while subscription is active
  hostingMode: 'multi_tenant' | 'dedicated_vercel';
  monthlyDesignsQuota: number;
  monthlyVideosQuota: number;
  monthlyWhatsappChats: number; // Explicit monthly WhatsApp quota pushed to T2 Agent
  maxRevisionsPerPost: number;
  appAccessMode: 'full_app' | 'landing_page';
  featuresAr: string[];
}

export const SAAS_PLANS: Record<SaasPlanId, SaasPlanSpec> = {
  trial_7d: {
    id: 'trial_7d',
    nameAr: 'التجربة المجانية الكاملة (7 أيام)',
    priceEgp: 0,
    adsBudgetEgp: 0,
    systemFeeEgp: 0,
    platformsCount: 2,
    domainIncluded: false,
    hostingMode: 'multi_tenant',
    monthlyDesignsQuota: 2,
    monthlyVideosQuota: 1,
    monthlyWhatsappChats: 500,
    maxRevisionsPerPost: 1,
    appAccessMode: 'full_app',
    featuresAr: [
      'تطبيق ويب حي (متجر / عيادة / مطعم / كافيه / سيارات / عقارات / براند شخصي) بدون بطاقة بنكية',
      'سرب التسويق الأورجانيك من قلب ألم جمهورك لجلب أول مبيعات قبل أي إعلانات ممولة',
      'خطة محتوى أسبوع التجربة (2 تصميم + 1 فيديو ريلز من تيتو ستوديو)',
      'تجربة وكيل المبيعات والواتساب 24/7',
    ],
  },
  growth_6000: {
    id: 'growth_6000',
    nameAr: 'باقة النمو (6,000 ج.م / شهر)',
    priceEgp: 6000,
    adsBudgetEgp: 3000,
    systemFeeEgp: 3000,
    platformsCount: 3,
    domainIncluded: false,
    hostingMode: 'multi_tenant',
    monthlyDesignsQuota: 12,
    monthlyVideosQuota: 4,
    monthlyWhatsappChats: 2000,
    maxRevisionsPerPost: 2,
    appAccessMode: 'full_app',
    featuresAr: [
      '50% ميزانية إعلانات ممولة مُدارة (3,000 ج.م) + 50% سيستم وأجنت (3,000 ج.م)',
      'ربط وتشغيل 3 منصات تواصل اجتماعي + رادار ألم أسبوعي',
      'تطبيق ويب/متجر متكامل على النظام المتعدد السريع (brand.t2os.app)',
      '12 تصميم جرافيك احترافي + 4 فيديوهات ريلز شهرياً من تيتو ستوديو',
      'وكيل مبيعات ذكي 24/7 حتى 2,000 رسالة AI/واتساب شهرياً',
    ],
  },
  enterprise_20000: {
    id: 'enterprise_20000',
    nameAr: 'باقة التوسع (20,000 ج.م / شهر)',
    priceEgp: 20000,
    adsBudgetEgp: 10000,
    systemFeeEgp: 10000,
    platformsCount: 5,
    domainIncluded: true,
    hostingMode: 'dedicated_vercel',
    monthlyDesignsQuota: 25,
    monthlyVideosQuota: 10,
    monthlyWhatsappChats: 6000,
    maxRevisionsPerPost: 4,
    appAccessMode: 'full_app',
    featuresAr: [
      '50% ميزانية إعلانات ممولة مُدارة (10,000 ج.م) + 50% سيستم وأجنت (10,000 ج.م)',
      'ربط وتشغيل 5 منصات + حملات رباعية مؤتمتة وسرب تسويق مستمر',
      'متجر/تطبيق مستقل على Vercel + دومين .com مباشر طوال فترة سريان الاشتراك',
      '25 تصميم جرافيك شهرياً + 10 فيديوهات ريلز شهرياً من تيتو ستوديو',
      'وكيل مبيعات ذكي 24/7 حتى 6,000 رسالة AI/واتساب شهرياً',
    ],
  },
  sovereign_50000: {
    id: 'sovereign_50000',
    nameAr: 'باقة السيادة (50,000 ج.م / شهر)',
    priceEgp: 50000,
    adsBudgetEgp: 25000,
    systemFeeEgp: 25000,
    platformsCount: 8,
    domainIncluded: true,
    hostingMode: 'dedicated_vercel',
    monthlyDesignsQuota: 60,
    monthlyVideosQuota: 20,
    monthlyWhatsappChats: 20000,
    maxRevisionsPerPost: 8,
    appAccessMode: 'full_app',
    featuresAr: [
      '50% ميزانية إعلانات ممولة مُدارة (25,000 ج.م) + 50% سيستم وأجنت (25,000 ج.م)',
      'ربط وتشغيل 8 منصات كاملة بأولوية تنفيذ ودعم مخصص',
      'متجر/تطبيق مستقل على Vercel + دومين .com مباشر طوال فترة سريان الاشتراك',
      'سقف استخدام عادل مرن: 60 تصميم + 20 فيديو ريلز شهرياً',
      'وكيل مبيعات ذكي 24/7 حتى 20,000 رسالة AI/واتساب شهرياً',
    ],
  },
  // Legacy aliases kept strictly for existing database records
  starter_1750: {
    id: 'starter_1750',
    nameAr: 'باقة النمو (6,000 ج.م / شهر)',
    priceEgp: 6000,
    adsBudgetEgp: 3000,
    systemFeeEgp: 3000,
    platformsCount: 3,
    domainIncluded: false,
    hostingMode: 'multi_tenant',
    monthlyDesignsQuota: 12,
    monthlyVideosQuota: 4,
    monthlyWhatsappChats: 2000,
    maxRevisionsPerPost: 2,
    appAccessMode: 'full_app',
    featuresAr: ['تم توحيد الباقات إلى 6,000 / 20,000 / 50,000 ج.م'],
  },
  growth_5000: {
    id: 'growth_5000',
    nameAr: 'باقة النمو (6,000 ج.م / شهر)',
    priceEgp: 6000,
    adsBudgetEgp: 3000,
    systemFeeEgp: 3000,
    platformsCount: 3,
    domainIncluded: false,
    hostingMode: 'multi_tenant',
    monthlyDesignsQuota: 12,
    monthlyVideosQuota: 4,
    monthlyWhatsappChats: 2000,
    maxRevisionsPerPost: 2,
    appAccessMode: 'full_app',
    featuresAr: ['تم توحيد الباقات إلى 6,000 / 20,000 / 50,000 ج.م'],
  },
  pro_10000: {
    id: 'pro_10000',
    nameAr: 'باقة النمو (6,000 ج.م / شهر)',
    priceEgp: 6000,
    adsBudgetEgp: 3000,
    systemFeeEgp: 3000,
    platformsCount: 3,
    domainIncluded: false,
    hostingMode: 'multi_tenant',
    monthlyDesignsQuota: 12,
    monthlyVideosQuota: 4,
    monthlyWhatsappChats: 2000,
    maxRevisionsPerPost: 2,
    appAccessMode: 'full_app',
    featuresAr: ['تم توحيد الباقات إلى 6,000 / 20,000 / 50,000 ج.م'],
  },
};

export function getDynamicSaasPlans(): Record<string, SaasPlanSpec> {
  const overrides = readPersistentJson<Record<string, Partial<SaasPlanSpec>>>('t2_saas_plans_override.json', {});
  const merged: Record<string, SaasPlanSpec> = { ...SAAS_PLANS };
  if (overrides && typeof overrides === 'object') {
    for (const [key, patch] of Object.entries(overrides)) {
      if (!patch || typeof patch !== 'object') continue;
      if (merged[key]) {
        merged[key] = { ...merged[key], ...patch };
      } else if (patch.id && patch.nameAr) {
        merged[key] = patch as SaasPlanSpec;
      }
    }
  }
  return merged;
}

export function saveDynamicSaasPlans(updates: Record<string, Partial<SaasPlanSpec>>): Record<string, SaasPlanSpec> {
  const currentOverrides = readPersistentJson<Record<string, Partial<SaasPlanSpec>>>('t2_saas_plans_override.json', {});
  const nextOverrides: Record<string, Partial<SaasPlanSpec>> = { ...currentOverrides };
  for (const [planId, patch] of Object.entries(updates || {})) {
    if (!patch || typeof patch !== 'object') continue;
    nextOverrides[planId] = { ...(nextOverrides[planId] || {}), ...patch };
  }
  savePersistentJson('t2_saas_plans_override', 't2_saas_plans_override.json', nextOverrides);
  return getDynamicSaasPlans();
}

export function resolveBrandPlanSpec(brand: any): SaasPlanSpec {
  const plans = getDynamicSaasPlans();
  const rawPlan = String(brand?.planId || brand?.subscriptionPlan || '').toLowerCase();
  const amount = Number(brand?.planAmount || brand?.monthlyRevenue || 0);

  if (rawPlan && plans[rawPlan]) return plans[rawPlan];
  if (rawPlan.includes('sovereign') || rawPlan.includes('50000') || amount >= (plans.sovereign_50000?.priceEgp || 50000)) {
    return plans.sovereign_50000 || SAAS_PLANS.sovereign_50000;
  }
  if (rawPlan.includes('enterprise') || rawPlan.includes('20000') || rawPlan.includes('25000') || (amount >= (plans.enterprise_20000?.priceEgp || 20000) && amount < (plans.sovereign_50000?.priceEgp || 50000))) {
    return plans.enterprise_20000 || SAAS_PLANS.enterprise_20000;
  }
  if (rawPlan.includes('growth') || rawPlan.includes('6000') || rawPlan.includes('5000') || rawPlan.includes('pro') || rawPlan.includes('10000') || rawPlan.includes('starter') || rawPlan.includes('1750') || amount > 0) {
    return plans.growth_6000 || SAAS_PLANS.growth_6000;
  }
  return plans.trial_7d || SAAS_PLANS.trial_7d;
}

export function resolveBrandAppAccessMode(brand: any): 'full_app' | 'landing_page' {
  if (brand?.forceFullApp === true) return 'full_app';
  const plan = resolveBrandPlanSpec(brand);
  return plan.appAccessMode;
}

export interface BrandQuotaUsageRecord {
  brandId: string;
  monthKey: string;
  designsUsed: number;
  videosUsed: number;
  updatedAt: string;
}

const QUOTA_STORE_FILE = 't2_brand_monthly_quotas.json';

function currentMonthKey(): string {
  return new Date().toISOString().slice(0, 7); // YYYY-MM
}

function normalizeQuotaBrandId(brandOrId: any): string {
  const raw = typeof brandOrId === 'string' ? brandOrId : (brandOrId?.id || brandOrId?.slug || 'default');
  return String(raw || 'default').trim().toLowerCase();
}

export function getBrandMonthlyQuotaStatus(brand: any): {
  brandId: string;
  monthKey: string;
  planId: SaasPlanId;
  planNameAr: string;
  appAccessMode: 'full_app' | 'landing_page';
  designsQuota: number;
  designsUsed: number;
  designsRemaining: number;
  videosQuota: number;
  videosUsed: number;
  videosRemaining: number;
} {
  const brandId = normalizeQuotaBrandId(brand);
  const monthKey = currentMonthKey();
  const plan = resolveBrandPlanSpec(brand);
  const store = readPersistentJson<Record<string, BrandQuotaUsageRecord>>(QUOTA_STORE_FILE, {});
  const key = `${brandId}:${monthKey}`;
  const rec = store[key] || { brandId, monthKey, designsUsed: 0, videosUsed: 0, updatedAt: '' };
  const designsRemaining = plan.monthlyDesignsQuota < 0 ? 9999 : Math.max(0, plan.monthlyDesignsQuota - rec.designsUsed);
  const videosRemaining = plan.monthlyVideosQuota < 0 ? 9999 : Math.max(0, plan.monthlyVideosQuota - rec.videosUsed);
  return {
    brandId,
    monthKey,
    planId: plan.id,
    planNameAr: plan.nameAr,
    appAccessMode: resolveBrandAppAccessMode(brand),
    designsQuota: plan.monthlyDesignsQuota,
    designsUsed: rec.designsUsed,
    designsRemaining,
    videosQuota: plan.monthlyVideosQuota,
    videosUsed: rec.videosUsed,
    videosRemaining,
  };
}

export function consumeBrandMonthlyQuota(
  brand: any,
  kind: 'design' | 'video',
  amount = 1
): { allowed: boolean; status: ReturnType<typeof getBrandMonthlyQuotaStatus>; reason?: string } {
  const status = getBrandMonthlyQuotaStatus(brand);
  const count = Math.max(1, Number(amount) || 1);

  if (kind === 'design' && status.designsQuota >= 0 && status.designsUsed + count > status.designsQuota) {
    return {
      allowed: false,
      status,
      reason: `تم استهلاك حصة التصميمات الشهرية لباقة ${status.planNameAr} (${status.designsUsed}/${status.designsQuota}). قم بالترقية لزيادة الحصة.`,
    };
  }
  if (kind === 'video' && status.videosQuota >= 0 && status.videosUsed + count > status.videosQuota) {
    return {
      allowed: false,
      status,
      reason: `تم استهلاك حصة الفيديوهات الشهرية لباقة ${status.planNameAr} (${status.videosUsed}/${status.videosQuota}). قم بالترقية لزيادة الحصة.`,
    };
  }

  const store = readPersistentJson<Record<string, BrandQuotaUsageRecord>>(QUOTA_STORE_FILE, {});
  const key = `${status.brandId}:${status.monthKey}`;
  const current = store[key] || {
    brandId: status.brandId,
    monthKey: status.monthKey,
    designsUsed: 0,
    videosUsed: 0,
    updatedAt: new Date().toISOString(),
  };
  if (kind === 'design') current.designsUsed += count;
  else current.videosUsed += count;
  current.updatedAt = new Date().toISOString();
  store[key] = current;
  savePersistentJson('t2_brand_monthly_quotas', QUOTA_STORE_FILE, store);

  return { allowed: true, status: getBrandMonthlyQuotaStatus(brand) };
}

/**
 * Rolls back consumed monthly quota if content/image/video generation fails or times out.
 */
export function refundBrandMonthlyQuota(
  brand: any,
  kind: 'design' | 'video',
  amount = 1
): ReturnType<typeof getBrandMonthlyQuotaStatus> {
  const status = getBrandMonthlyQuotaStatus(brand);
  const count = Math.max(1, Number(amount) || 1);
  const store = readPersistentJson<Record<string, BrandQuotaUsageRecord>>(QUOTA_STORE_FILE, {});
  const key = `${status.brandId}:${status.monthKey}`;
  const current = store[key];
  if (current) {
    if (kind === 'design') {
      current.designsUsed = Math.max(0, (Number(current.designsUsed) || 0) - count);
    } else {
      current.videosUsed = Math.max(0, (Number(current.videosUsed) || 0) - count);
    }
    current.updatedAt = new Date().toISOString();
    store[key] = current;
    savePersistentJson('t2_brand_monthly_quotas', QUOTA_STORE_FILE, store);
  }
  return getBrandMonthlyQuotaStatus(brand);
}
