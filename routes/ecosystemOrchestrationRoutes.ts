import crypto from "crypto";
import type { Express, Request, Response } from "express";
import { generateContentWithRouter } from "../services/aiModelRouter";
import { loadGeminiKeysFromEnv } from "../services/geminiKeyPool";
import { verifyAdminRequest } from "../services/serverAdminAuth";
import { getLiveTelemetrySummary, recordLiveEvent, type LiveEventType } from "../services/liveTelemetryService";
import { getTitoStudioBaseUrl, titoStudioApi } from "../services/titoStudioApiClient";
import { t2AgentApi } from "../services/t2AgentApiClient";
import { getUnifiedGrowthBrands, persistBrandUpdateAcrossEcosystem } from "../services/obsidianVaultService";
import { classifyBrandArchetype } from "../services/appArchetypeClassifier";
import { enqueueStudioDelegationJob } from "../services/studioDelegationQueue";

function safeKeyEqual(a: string, b: string): boolean {
  const ha = crypto.createHash("sha256").update(a).digest();
  const hb = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

async function authorizeStudioOrAdmin(req: Request): Promise<boolean> {
  const adminCheck = await verifyAdminRequest(req).catch(() => ({ ok: false }));
  if (adminCheck.ok) return true;

  const provided = String(req.headers["x-api-key"] || req.headers["x-t2-api-key"] || "").trim();
  if (!provided) return false;
  const candidates = [
    process.env.T2_REMOTE_API_KEY,
    process.env.TITO_STUDIO_API_KEY,
    process.env.ADMIN_API_SECRET,
    process.env.ADMIN_SECRET_KEY,
  ]
    .map((v) => String(v || "").trim())
    .filter(Boolean);
  return candidates.some((expected) => safeKeyEqual(provided, expected));
}

export interface MarketResearchStrategyOutput {
  marketResearch: string;
  marketingStrategy: {
    targetAudience: string;
    positioning: string;
    coreOffer: string;
    conversionFunnel: string;
  };
  painPoints: string[];
  strategicPillars: string[];
  contentPlan: Array<{
    title: string;
    type: "image" | "reel" | "video" | "carousel" | "story";
    caption: string;
    visualPrompt: string;
    pillarLabel: string;
    painPoint: string;
    scheduledPlatforms: string[];
  }>;
  source: "gemini_ai" | "domain_fallback";
}

import { resolveBrandPlanSpec } from "../services/saasPlansService";

type ContentPlanItem = MarketResearchStrategyOutput["contentPlan"][number];

export function resolvePlanContentQuota(params: {
  planMode?: "trial_3" | "paid_8" | "paid_monthly";
  planId?: string;
  planPriceEgp?: number;
}): { designsCount: number; videosCount: number; totalCount: number; planId: string } {
  if (params.planMode === "trial_3") {
    return { designsCount: 2, videosCount: 1, totalCount: 3, planId: "trial_7d" };
  }
  const spec = resolveBrandPlanSpec({
    planId: params.planId,
    planAmount: params.planPriceEgp,
  });
  const designsCount = spec.monthlyDesignsQuota > 0 ? spec.monthlyDesignsQuota : 8;
  const videosCount = spec.monthlyVideosQuota > 0 ? spec.monthlyVideosQuota : 2;
  return {
    designsCount,
    videosCount,
    totalCount: designsCount + videosCount,
    planId: spec.id,
  };
}

function enforceContentPlanMode(
  items: ContentPlanItem[],
  planMode: "trial_3" | "paid_8" | "paid_monthly",
  brandName: string,
  industry: string,
  painPoints: string[],
  strategicPillars: string[],
  planId?: string,
  planPriceEgp?: number
): ContentPlanItem[] {
  const quota = resolvePlanContentQuota({ planMode, planId, planPriceEgp });
  const normalized = Array.isArray(items) ? items : [];
  const imageItems = normalized.filter((it) => it.type !== "reel" && it.type !== "video").slice(0, quota.designsCount);
  const reelItems = normalized.filter((it) => it.type === "reel" || it.type === "video").slice(0, quota.videosCount);

  while (imageItems.length < quota.designsCount) {
    const idx = imageItems.length;
    const pain = painPoints[idx % Math.max(1, painPoints.length)] || `تحديات الجودة في ${industry}`;
    imageItems.push({
      title: `${brandName} — تصميم محتوى #${idx + 1}`,
      type: "image",
      caption: `مع ${brandName} بنقدملك أفضل تجربة احترافية في ${industry}. تواصل معنا الآن عبر واتساب أو اطلب مباشرة من التطبيق!`,
      visualPrompt: `تصميم جرافيك سوشيال ميديا احترافي لبراند ${brandName} في مجال ${industry} يعالج "${pain}"`,
      pillarLabel: strategicPillars[idx % Math.max(1, strategicPillars.length)] || "التوعية والثقة",
      painPoint: pain,
      scheduledPlatforms: ["facebook", "instagram"],
    });
  }

  while (reelItems.length < quota.videosCount) {
    const idx = reelItems.length;
    const pain = painPoints[idx % Math.max(1, painPoints.length)] || `سرعة التنفيذ والجودة في ${industry}`;
    reelItems.push({
      title: `${brandName} — فيديو ريل إعلاني #${idx + 1}`,
      type: "reel",
      caption: `شاهد كيف يختصر ${brandName} عليك الوقت والمجهود في ${industry}. احجز أو اطلب الآن!`,
      visualPrompt: `فيديو ريل عمودي قصير ديناميكي لبراند ${brandName} في مجال ${industry} يستعرض المنتج/الخدمة بإضاءة سينمائية — النسخة #${idx + 1}`,
      pillarLabel: strategicPillars[idx % Math.max(1, strategicPillars.length)] || "ريلز سريعة الانتشار",
      painPoint: pain,
      scheduledPlatforms: ["instagram", "facebook", "tiktok"],
    });
  }

  return [...imageItems, ...reelItems.map((r) => ({ ...r, type: "reel" as const }))];
}

export async function conductAIMarketResearchAndStrategy(params: {
  clinicId?: string;
  brandName: string;
  industry: string;
  appTemplate?: string;
  city?: string;
  productsSample?: string[];
  organicPainPoints?: string[];
  trendingAngles?: string[];
  dialect?: string;
  planMode?: "trial_3" | "paid_8" | "paid_monthly";
  planId?: string;
  planPriceEgp?: number;
  autoEnqueueExecution?: boolean;
}): Promise<
  MarketResearchStrategyOutput & {
    studioEnqueued?: boolean;
    studioJobId?: string;
    adBudgetPlan?: any;
    studioStatus?: "synced" | "queued_retry" | "degraded";
  }
> {
  const {
    clinicId,
    brandName,
    industry,
    appTemplate = "products_erp",
    city = "مصر",
    productsSample = [],
    organicPainPoints = [],
    trendingAngles = [],
    dialect = "اللهجة المصرية الاحترافية",
    planMode = "paid_monthly",
    planId,
    planPriceEgp = 6000,
    autoEnqueueExecution = true,
  } = params;

  const targetClinicId = String(clinicId || brandName || "brand_default").trim();
  const studioPlanMode = planMode === "trial_3" ? "trial_3" : "paid_monthly";
  const resolvedQuota = resolvePlanContentQuota({ planMode, planId, planPriceEgp });

  try {
    const res: any = await titoStudioApi.generateFullStrategyAndPlan({
      clinicId: targetClinicId,
      brandName,
      industry,
      appTemplate,
      city,
      dialect,
      productsSample,
      organicPainPoints,
      trendingAngles,
      planMode: studioPlanMode,
      planId: resolvedQuota.planId,
      targetDesignsCount: resolvedQuota.designsCount,
      targetVideosCount: resolvedQuota.videosCount,
      planPriceEgp,
      autoEnqueueExecution,
    });

    const mappedPain = Array.isArray(res?.painPoints) ? res.painPoints.map(String) : [];
    const mappedPillars = Array.isArray(res?.strategicPillars)
      ? res.strategicPillars.map(String)
      : ["التوعية والثقة", "إثبات الجودة", "العروض والتحويل", "الريلز والانتشار"];
    const mappedItems: ContentPlanItem[] = Array.isArray(res?.contentPlan) ? res.contentPlan : [];

    return {
      marketResearch: String(res?.marketResearch || ""),
      marketingStrategy: {
        targetAudience: String(res?.marketingStrategy?.targetAudience || `عملاء ${industry} في ${city}`),
        positioning: String(res?.marketingStrategy?.positioning || `${brandName} — ${industry}`),
        coreOffer: String(res?.marketingStrategy?.coreOffer || "طلب/حجز مباشر مع متابعة فورية"),
        conversionFunnel: String(res?.marketingStrategy?.conversionFunnel || "إعلان وريلز ← واتساب/تطبيق ← تحويل مؤكد"),
      },
      painPoints: mappedPain,
      strategicPillars: mappedPillars,
      contentPlan: enforceContentPlanMode(mappedItems, planMode, brandName, industry, mappedPain, mappedPillars, planId, planPriceEgp),
      source: res?.source === "tito_studio_ai" ? "gemini_ai" : "domain_fallback",
      studioEnqueued: Boolean(res?.studioEnqueued),
      studioJobId: res?.studioJobId,
      adBudgetPlan: res?.adBudgetPlan || null,
      studioStatus: "synced",
    };
  } catch (err: any) {
    console.warn(`[Orchestration] Studio strategy delegation queued retry for ${targetClinicId}:`, err?.message);
    const queued = await enqueueStudioDelegationJob("generate_strategy", {
      clinicId: targetClinicId,
      brandName,
      industry,
      appTemplate,
      city,
      dialect,
      productsSample,
      organicPainPoints,
      trendingAngles,
      planMode: studioPlanMode,
      planPriceEgp,
      autoEnqueueExecution,
    });
    const fallbackItems = enforceContentPlanMode([], planMode, brandName, industry, [], ["التوعية والثقة"], planId, planPriceEgp);
    return {
      marketResearch: "",
      marketingStrategy: {
        targetAudience: "",
        positioning: "",
        coreOffer: "",
        conversionFunnel: "",
      },
      painPoints: [],
      strategicPillars: ["التوعية والثقة"],
      contentPlan: fallbackItems,
      source: "domain_fallback",
      studioEnqueued: queued.queued,
      studioJobId: queued.jobId,
      studioStatus: queued.queued ? "queued_retry" : "degraded",
    };
  }
}

async function syncStrategyAndIdeasToStudio(params: {
  clinicId: string;
  brandName: string;
  industry: string;
  primaryColor?: string;
  strategyPack: MarketResearchStrategyOutput;
}): Promise<void> {
  const { clinicId, brandName, industry, primaryColor, strategyPack } = params;
  if (!clinicId || !strategyPack) return;
  try {
    await titoStudioApi.executeRemoteAction("brand.update", clinicId, {
      usp: `${brandName} — ${strategyPack.marketingStrategy?.coreOffer || strategyPack.marketingStrategy?.positioning || industry}`,
      targetAudience: strategyPack.marketingStrategy?.targetAudience || `عملاء ${industry}`,
      strategy: {
        positioning: strategyPack.marketingStrategy?.positioning || `${brandName} — ${industry}`,
        pillars: strategyPack.strategicPillars || [],
        conversionPath: strategyPack.marketingStrategy?.conversionFunnel || "",
        visualPreference: "agency_graphic",
      },
      brandKit: {
        primaryColor: primaryColor || "#06b6d4",
        visualPreference: "agency_graphic",
      },
      strategicPainPoints: strategyPack.painPoints || [],
    }).catch(() => {});

    const topIdeas = (strategyPack.contentPlan || []).slice(0, 3);
    for (const idea of topIdeas) {
      await titoStudioApi.executeRemoteAction("ideas.create", clinicId, {
        title: idea.title || brandName,
        hook: idea.title || brandName,
        description: idea.caption || idea.visualPrompt || "",
        trendReason: idea.painPoint || idea.pillarLabel || "",
        suggestedType: idea.type === "reel" || idea.type === "video" ? "video" : "image",
        category: idea.pillarLabel || "أفكار استراتيجية",
        status: "pending",
      }).catch(() => {});
    }
  } catch (err: any) {
    console.warn(`[Orchestration] syncStrategyAndIdeasToStudio skipped for ${clinicId}:`, err?.message);
  }
}

/**
 * Post-subscription automated growth engine:
 * 1) Runs AI Market Research & builds full Marketing Strategy + 8-item Content Plan (images + Veo reels/videos)
 * 2) Initializes 50% Smart Ad Budget Allocation Plan
 * 3) Saves Strategy & Idea Bank into Studio's Strategic Lab (/api/strategy/save)
 * 4) Enqueues full content plan into Studio's background execution (Copy + Image + Veo Video + QA Gate)
 */
export async function triggerPostSubscriptionGrowthCycle(input: {
  brandId: string;
  planPriceEgp: number;
  planName?: string;
}): Promise<{
  ok: boolean;
  brandId: string;
  adBudgetEgp: number;
  studioEnqueued: boolean;
  studioJobId?: string;
  strategySavedToStudio: boolean;
  researchSource: "gemini_ai" | "domain_fallback";
  painPoints: string[];
}> {
  const brands = getUnifiedGrowthBrands();
  const brand: any = brands.find(
    (b: any) => b.id === input.brandId || b.slug === input.brandId
  );
  const brandName = String(brand?.name || input.brandId);
  const industry = String(brand?.businessType || brand?.industry || "تجارة وخدمات");
  const city = String(brand?.city || brand?.location || "مصر");
  const productsSample: string[] = Array.isArray(brand?.productsCatalog)
    ? brand.productsCatalog.map((p: any) => String(p?.name || p || "")).filter(Boolean)
    : [];
  const adBudgetEgp = Math.round(Math.max(0, Number(input.planPriceEgp) || 0) * 0.5);

  const clinicId = String(brand?.titoStudioClinicId || brand?.id || input.brandId);
  const appTemplate = classifyBrandArchetype(brand);

  // Run dynamic Organic Marketing Swarm first & auto-wire to Studio + Sales Agent
  let swarmPainPoints: string[] = [];
  let swarmTrendingAngles: string[] = [];
  try {
    const { runAndWireOrganicSwarmForBrand } = await import("../services/organicPainSwarmService");
    const swarmRes = await runAndWireOrganicSwarmForBrand({
      brandId: brand?.id || input.brandId,
      brandName,
      businessType: industry,
      appTemplate,
      city,
      productsSample,
      syncToStudio: true,
      syncToAgent: true,
    });
    swarmPainPoints = swarmRes.painPoints || [];
    swarmTrendingAngles = swarmRes.trendingAngles || [];
  } catch (swErr: any) {
    console.warn(`[Orchestration] Post-subscription organic swarm skipped for ${input.brandId}:`, swErr?.message);
  }

  const strategyPack = await conductAIMarketResearchAndStrategy({
    clinicId,
    brandName,
    industry,
    appTemplate,
    city,
    productsSample,
    organicPainPoints: swarmPainPoints,
    trendingAngles: swarmTrendingAngles,
    planMode: "paid_8",
    planPriceEgp: input.planPriceEgp,
    autoEnqueueExecution: true,
  });

  const strategySavedToStudio = strategyPack.studioStatus === "synced";
  const studioEnqueued = Boolean(strategyPack.studioEnqueued);
  const studioJobId = strategyPack.studioJobId;
  const adPlan = strategyPack.adBudgetPlan || null;

  await syncStrategyAndIdeasToStudio({
    clinicId,
    brandName,
    industry,
    primaryColor: brand?.primaryColor,
    strategyPack,
  });

  if (brand?.id) {
    persistBrandUpdateAcrossEcosystem(brand.id, {
      postSubscriptionStrategyActivatedAt: new Date().toISOString(),
      marketResearchReport: strategyPack.marketResearch,
      marketingStrategy: strategyPack.marketingStrategy,
      strategicPainPoints: strategyPack.painPoints,
      strategicPillars: strategyPack.strategicPillars,
      adBudgetEgp,
      smartAdBudgetPlan: adPlan,
    } as any);
  }

  return {
    ok: true,
    brandId: input.brandId,
    adBudgetEgp,
    studioEnqueued,
    studioJobId,
    strategySavedToStudio,
    researchSource: strategyPack.source,
    painPoints: strategyPack.painPoints,
  };
}

export async function triggerTrialOnboardingCycle(input: {
  brandId: string;
  brandName?: string;
  industry?: string;
  city?: string;
  productsSample?: string[];
  organicPainPoints?: string[];
  trendingAngles?: string[];
  dialect?: string;
}): Promise<{
  ok: boolean;
  brandId: string;
  trialStartedAt: string;
  trialEndsAt: string;
  contentItemsCount: number;
  studioEnqueued: boolean;
  studioJobId?: string;
}> {
  const brands = getUnifiedGrowthBrands();
  const brand: any = brands.find(
    (b: any) => b.id === input.brandId || b.slug === input.brandId
  );
  const brandName = String(input.brandName || brand?.name || input.brandId);
  const industry = String(input.industry || brand?.businessType || brand?.industry || "تجارة وخدمات");
  const city = String(input.city || brand?.city || brand?.location || "مصر");
  const productsSample: string[] = Array.isArray(input.productsSample) && input.productsSample.length > 0
    ? input.productsSample
    : Array.isArray(brand?.productsCatalog)
      ? brand.productsCatalog.map((p: any) => String(p?.name || p || "")).filter(Boolean)
      : [];

  const trialStartedAt = new Date().toISOString();
  const trialEndsAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  const clinicId = String(brand?.titoStudioClinicId || brand?.id || input.brandId);
  const appTemplate = classifyBrandArchetype(brand);

  // Run dynamic Organic Marketing Swarm first (non-blocking guard) & feed its pain points/trends into Studio Strategy
  let trialSwarmPains: string[] = [];
  let trialSwarmTrends: string[] = [];
  try {
    const { runAndWireOrganicSwarmForBrand } = await import("../services/organicPainSwarmService");
    const swarmRes = await runAndWireOrganicSwarmForBrand({
      brandId: brand?.id || input.brandId,
      brandName,
      businessType: industry,
      appTemplate,
      city,
      dialect: input.dialect || brand?.dialect,
      liveUrl: brand?.liveUrl || brand?.vercelUrl,
      productsSample,
      syncToStudio: true,
      syncToAgent: true,
    });
    trialSwarmPains = swarmRes.painPoints || [];
    trialSwarmTrends = swarmRes.trendingAngles || [];
  } catch (swErr: any) {
    console.warn(`[Orchestration] Trial organic swarm skipped for ${input.brandId}:`, swErr?.message);
  }

  // Full 3-item strategy plan (2 designs + 1 reel) is saved for the free week,
  // but ONLY the 1st design image is generated automatically on signup so paid quota stays protected
  // until the admin triggers the remaining week content.
  const strategyPack = await conductAIMarketResearchAndStrategy({
    clinicId,
    brandName,
    industry,
    appTemplate,
    city,
    productsSample,
    organicPainPoints: trialSwarmPains,
    trendingAngles: trialSwarmTrends,
    dialect: input.dialect || brand?.dialect || "اللهجة المصرية الاحترافية",
    planMode: "trial_3",
    planPriceEgp: 0,
    autoEnqueueExecution: false,
  });

  await syncStrategyAndIdeasToStudio({
    clinicId,
    brandName,
    industry,
    primaryColor: brand?.primaryColor,
    strategyPack,
  });

  let studioEnqueued = Boolean(strategyPack.studioEnqueued);
  let studioJobId = strategyPack.studioJobId;
  const firstDesignItem =
    (strategyPack.contentPlan || []).find((it: any) => it?.type !== "reel" && it?.type !== "video") ||
    strategyPack.contentPlan?.[0];

  if (firstDesignItem) {
    try {
      const { titoStudioApi } = await import("../services/titoStudioApiClient");
      const firstGenRes: any = await titoStudioApi.executeRemoteAction("content.generate_design", clinicId, {
        topic: firstDesignItem.title || brandName,
        prompt: firstDesignItem.visualPrompt || firstDesignItem.caption || firstDesignItem.title || brandName,
        textMode: "agency_graphic",
        platforms: ["instagram", "facebook"],
        saveToCalendar: true,
        sendToShowroom: true,
        status: "scheduled",
      });
      studioEnqueued = true;
      studioJobId = firstGenRes?.result?.savedId || firstGenRes?.savedId || studioJobId;
    } catch {}
  }

  // Ensure T2 Agent channels (WhatsApp + Messenger + Comments) & 7-day trial limits are flagged
  try {
    const agentBrandId = String(brand?.agentBrandId || brand?.slug || input.brandId);
    await t2AgentApi.executeExternalAdminAction("update_brand_trial", {
      brandId: agentBrandId,
      subscriptionStatus: "TRIAL",
      trialStartsAt: trialStartedAt,
      trialEndsAt,
      monthlyQuotaLimit: 500,
      channels: { whatsapp: true, messenger: true, comments: true },
    }).catch(() => {});
  } catch {}

  try {
    persistBrandUpdateAcrossEcosystem(brand?.id || input.brandId, {
      subscriptionStatus: "trial",
      planId: "trial_7d",
      trialStartedAt,
      trialEndsAt,
      weekContentPlan: strategyPack.contentPlan,
      marketResearchReport: strategyPack.marketResearch,
      marketingStrategy: strategyPack.marketingStrategy,
      strategicPainPoints: strategyPack.painPoints,
      strategicPillars: strategyPack.strategicPillars,
      agentChannels: { whatsapp: true, messenger: true, comments: true },
    } as any);
  } catch {}

  try {
    const { upsertBrandRegistryEntry } = await import("../services/brandRegistryService");
    upsertBrandRegistryEntry(brand?.slug || brand?.id || input.brandId, {
      slug: brand?.slug || input.brandId,
      name: brandName,
      lifecycleStage: "trial",
      subscriptionStatus: "trial",
      trialStartedAt,
      trialEndsAt,
    });
  } catch {}

  return {
    ok: true,
    brandId: input.brandId,
    trialStartedAt,
    trialEndsAt,
    contentItemsCount: strategyPack.contentPlan.length,
    studioEnqueued,
    studioJobId,
  };
}

const ALLOWED_STOREFRONT_BEACON_EVENTS = new Set<LiveEventType>([
  "store_visit",
  "product_view",
  "cart_add",
]);

export function registerEcosystemOrchestrationRoutes(app: Express): void {
  // 1) Webhook from Tito Studio when QA-approved content enters the client's Showroom
  app.post("/api/studio/showroom-ready", async (req: Request, res: Response) => {
    if (!(await authorizeStudioOrAdmin(req))) {
      return res.status(401).json({ ok: false, error: "Unauthorized: valid studio API key or admin token required." });
    }
    try {
      const { clinicId, brandName, clientPhone, jobId, approvedCount, humanReviewCount, showroomUrl } = req.body || {};
      const safeBrandId = String(clinicId || "").trim();
      const count = Math.max(1, Number(approvedCount) || 1);
      if (!safeBrandId) {
        return res.status(400).json({ ok: false, error: "clinicId is required" });
      }

      const ev = recordLiveEvent({
        source: "t2_studio",
        eventType: "showroom_ready",
        brandId: safeBrandId,
        customerPhone: clientPhone ? String(clientPhone) : undefined,
        summary: `تم اعتماد ${count} منشورات بجودة QA وإرسالها إلى شو روم ${brandName || safeBrandId}`,
        raw: { jobId, approvedCount: count, humanReviewCount: Number(humanReviewCount) || 0, showroomUrl },
      });

      let whatsappNotified = false;
      let phone = String(clientPhone || "").trim();
      if (!phone) {
        const matchedBrand: any = getUnifiedGrowthBrands().find(
          (b: any) =>
            b.id === safeBrandId ||
            b.slug === safeBrandId ||
            String((b as any).titoStudioClinicId || "") === safeBrandId
        );
        phone = String(matchedBrand?.whatsapp || matchedBrand?.phone || "").trim();
      }
      if (phone) {
        const portalLink =
          showroomUrl || `https://studio.t2os.app/?view=clientPortal&brandId=${encodeURIComponent(safeBrandId)}`;
        const msg =
          `أهلاً بك يا فندم 👋✨\n` +
          `ظلك الذكي انتهى للتو من تجهيز وفحص جودة ${count} منشورات جديدة لبراند (${brandName || safeBrandId})، وهي الآن جاهزة في الشو روم بانتظار موافقتك أو تعديلك:\n` +
          `${portalLink}`;
        try {
          await t2AgentApi.sendManualReply(safeBrandId, phone, msg);
          whatsappNotified = true;
        } catch {}
      }

      return res.json({
        ok: true,
        eventId: ev.id,
        whatsappNotified,
        approvedCount: count,
      });
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err?.message || "Failed recording showroom-ready notification" });
    }
  });

  // 2) Public Storefront Pixel Beacon (store_visit, product_view, cart_add)
  app.post("/api/telemetry/storefront-event", (req: Request, res: Response) => {
    try {
      const b = req.body || {};
      const eventType = String(b.eventType || "").trim() as LiveEventType;
      const brandId = String(b.brandId || b.slug || "").trim().slice(0, 100);
      if (!brandId || !ALLOWED_STOREFRONT_BEACON_EVENTS.has(eventType)) {
        return res.status(400).json({
          ok: false,
          error: "Validation failed: brandId and eventType (store_visit | product_view | cart_add) required.",
        });
      }
      const productName = b.productName ? String(b.productName).slice(0, 140) : "";
      const amountEgp = Number(b.amountEgp) > 0 ? Number(b.amountEgp) : undefined;
      const summaryMap: Record<string, string> = {
        store_visit: `زيارة جديدة لمتجر ${brandId}`,
        product_view: `مشاهدة منتج ${productName || ""} في متجر ${brandId}`.trim(),
        cart_add: `إضافة للسلة: ${productName || "منتج"} في متجر ${brandId}`,
      };
      const ev = recordLiveEvent({
        source: "storefront_pixel",
        eventType,
        brandId,
        amountEgp,
        summary: summaryMap[eventType],
        raw: { productName, pagePath: b.pagePath ? String(b.pagePath).slice(0, 200) : undefined },
      });
      return res.status(201).json({ ok: true, eventId: ev.id });
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err?.message || "Telemetry ingest failed" });
    }
  });

  // 3) Unified Live Pulse for Jarvis / Shadow
  app.get("/api/telemetry/pulse", (req: Request, res: Response) => {
    const brandId = req.query.brandId ? String(req.query.brandId).trim() : undefined;
    return res.json({
      ok: true,
      checkedAt: new Date().toISOString(),
      pulse: getLiveTelemetrySummary(brandId),
    });
  });

  // 4) Admin Trigger for Post-Subscription Market Strategy + 50% Ad Budget + Studio Execution
  app.post("/api/admin/brands/:brandId/activate-growth-cycle", async (req: Request, res: Response) => {
    const auth = await verifyAdminRequest(req);
    if (!auth.ok) {
      return res.status(401).json({ ok: false, error: "Unauthorized: admin access required." });
    }
    try {
      const brandId = String(req.params.brandId || "").trim();
      const planPriceEgp = Math.max(0, Number(req.body?.planPriceEgp) || 5000);
      const result = await triggerPostSubscriptionGrowthCycle({
        brandId,
        planPriceEgp,
        planName: req.body?.planName ? String(req.body.planName) : undefined,
      });
      return res.json(result);
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err?.message || "Growth cycle activation failed" });
    }
  });
}
