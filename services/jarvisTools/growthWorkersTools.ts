import { startAsyncGoogleFlowVideoJob } from "../virtualComputerService";
import { runPainRadarScan } from "../painRadarService";
import { runMysteryShopperSwarm } from "../mysteryShopperSwarmService";
import { launchFourSplitAdCampaign } from "../growthAgencyEngine";
import { runGoogleSeoAndGa4Audit, submitSitemapToSearchConsole } from "../googleSeoGrowthAgent";
import { enqueueBrandReelRender } from "../reelsEngineClient";
import { runAndWireOrganicSwarmForBrand } from "../organicPainSwarmService";
import {
  runSocialScoutScan,
  sendBatchOffersToScoutTargets,
  sendDirectOfferToScoutTarget,
} from "../socialScoutAgentService";
import type { JarvisToolDispatchResult, JarvisToolExecutionContext } from "./types";

export async function executeGrowthWorkersTool(
  ctx: JarvisToolExecutionContext
): Promise<JarvisToolDispatchResult> {
  const { callName, args, persona, brandId, targetBrand } = ctx;

  if (
    callName !== "run_google_flow_video" &&
    callName !== "run_pain_radar_scan" &&
    callName !== "run_social_scout_agent" &&
    callName !== "send_social_scout_offer" &&
    callName !== "run_mystery_shopper_audit" &&
    callName !== "launch_four_split_ad_campaign" &&
    callName !== "run_google_seo_ga4_agent" &&
    callName !== "render_brand_reel" &&
    callName !== "run_brand_organic_pain_swarm"
  ) {
    return { handled: false };
  }

  if (callName === "run_brand_organic_pain_swarm") {
    const targetId = String(args.brandId || targetBrand?.slug || brandId || "").trim();
    if (!targetId) {
      return { handled: true, backendExecutionResult: { ok: false, message: "يرجى تحديد البراند أولاً لتشغيل سرب التسويق الأورجانيك." } };
    }
    const result = await runAndWireOrganicSwarmForBrand(targetId, {
      city: String(args.city || targetBrand?.city || "مصر"),
      syncToStudio: true,
      syncToAgent: true,
    });
    return { handled: true, backendExecutionResult: result };
  }

  if (callName === "run_social_scout_agent") {
    const requestedBrand = String(args.brandId || targetBrand?.slug || brandId || (persona === "tito" ? "t2_digital_os" : "")).trim();
    if (!requestedBrand) {
      return {
        handled: true,
        backendExecutionResult: { ok: false, message: "يرجى تأسيس أو اختيار براندك أولاً لتشغيل أجنت كشافة السوشيال ميديا." },
      };
    }
    const scopedBrandId = persona === "tito" ? requestedBrand : String(targetBrand?.slug || brandId || requestedBrand);
    const customKeywords = String(args.keywords || "")
      .split(/[,،\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const scoutRes = await runSocialScoutScan({
      brandId: scopedBrandId,
      customKeywords: customKeywords.length > 0 ? customKeywords : undefined,
      maxOpportunities: Number(args.maxOpportunities || 8),
    });
    return { handled: true, backendExecutionResult: scoutRes };
  }

  if (callName === "send_social_scout_offer") {
    const requestedBrand = String(args.brandId || targetBrand?.slug || brandId || (persona === "tito" ? "t2_digital_os" : "")).trim();
    const scopedBrandId = persona === "tito" ? requestedBrand : String(targetBrand?.slug || brandId || requestedBrand);
    if (!scopedBrandId) {
      return {
        handled: true,
        backendExecutionResult: { ok: false, message: "يرجى تحديد البراند أولاً لإرسال العرض للعملاء المستهدفين." },
      };
    }
    if (args.batch === true || !String(args.opportunityId || "").trim()) {
      const batchRes = await sendBatchOffersToScoutTargets(scopedBrandId, 5);
      return { handled: true, backendExecutionResult: batchRes };
    }
    const rawCh = String(args.channel || "whatsapp").trim().toLowerCase();
    const ch: "whatsapp" | "dm" | "email" = rawCh === "email" ? "email" : rawCh === "dm" ? "dm" : "whatsapp";
    const singleRes = await sendDirectOfferToScoutTarget({
      opportunityId: String(args.opportunityId).trim(),
      brandId: scopedBrandId,
      channel: ch,
      recipient: args.recipient ? String(args.recipient).trim() : undefined,
      message: args.message ? String(args.message).trim() : undefined,
    });
    return { handled: true, backendExecutionResult: singleRes };
  }

  if (callName === "render_brand_reel") {
    if (persona !== "tito") {
      return {
        handled: true,
        backendExecutionResult: { ok: false, forbidden: true, message: "تشغيل محرك المونتاج متاح لوضع الماستر أدمن فقط." },
      };
    }
    const targetId = String(args.brandId || targetBrand?.slug || brandId || "").trim();
    const videoUrl = String(args.videoUrl || "").trim();
    if (!targetId || !videoUrl) {
      return { handled: true, backendExecutionResult: { ok: false, message: "يرجى تحديد البراند ورابط الفيديو الخام (videoUrl)." } };
    }
    const rendered = await enqueueBrandReelRender({
      videoUrl,
      brand: {
        id: targetId,
        industry: String(targetBrand?.businessType || "general"),
        name_ar: String(targetBrand?.name || targetId),
        subtitle_ar: String(targetBrand?.slogan || targetBrand?.businessType || ""),
        phone: String(targetBrand?.phone || ""),
        address_ar: String(targetBrand?.address || ""),
      },
      logoUrl: String(args.logoUrl || targetBrand?.logoUrl || ""),
      outroBgUrl: args.outroBgUrl ? String(args.outroBgUrl) : undefined,
      beforeUrl: args.beforeUrl ? String(args.beforeUrl) : undefined,
      afterUrl: args.afterUrl ? String(args.afterUrl) : undefined,
      hookTag: args.hookTag ? String(args.hookTag) : undefined,
      hookLine1: args.hookLine1 ? String(args.hookLine1) : undefined,
      hookLine2: args.hookLine2 ? String(args.hookLine2) : undefined,
      musicStyle: args.musicStyle ? String(args.musicStyle) : undefined,
    });
    return { handled: true, backendExecutionResult: rendered };
  }

  if (callName === "launch_four_split_ad_campaign") {
    if (persona !== "tito") {
      return {
        handled: true,
        backendExecutionResult: {
          ok: false,
          forbidden: true,
          message: "إطلاق الحملات الإعلانية الرباعية متاح لوضع الماستر أدمن فقط.",
        },
      };
    }
    const targetId = String(args.brandId || targetBrand?.slug || brandId || "").trim();
    if (!targetId) {
      return { handled: true, backendExecutionResult: { ok: false, message: "يرجى تحديد البراند أولاً لإطلاق الحملة الرباعية." } };
    }
    const suite = await launchFourSplitAdCampaign({
      brandId: targetId,
      totalBudgetEgp: Number(args.totalBudgetEgp || 2500),
      platform: (args.platform as any) || "meta",
      topPerformerPostId: args.topPerformerPostId ? String(args.topPerformerPostId) : undefined,
      customHook: args.customHook ? String(args.customHook) : undefined,
    });
    return { handled: true, backendExecutionResult: { ok: true, suite } };
  }

  if (callName === "run_google_seo_ga4_agent") {
    const targetId = String(args.brandId || targetBrand?.slug || brandId || "").trim();
    if (!targetId) {
      return { handled: true, backendExecutionResult: { ok: false, message: "يرجى تحديد البراند أولاً لفحص SEO و GA4." } };
    }
    const action = String(args.action || "audit").trim();
    if (action === "submit_sitemap") {
      const res = await submitSitemapToSearchConsole(targetId);
      return { handled: true, backendExecutionResult: res };
    }
    const audit = await runGoogleSeoAndGa4Audit(targetId);
    return { handled: true, backendExecutionResult: { ok: true, audit } };
  }

  if (persona !== "tito") {
    return {
      handled: true,
      backendExecutionResult: {
        ok: false,
        forbidden: true,
        message: "هذه الأداة التنفيذية (الحاسوب الافتراضي / رادار العملاء / سرب التجربة) متاحة فقط لوضع الماستر أدمن.",
      },
    };
  }

  if (callName === "run_google_flow_video") {
    const prompt = String(args.prompt || "").trim();
    if (!prompt) {
      return {
        handled: true,
        backendExecutionResult: { ok: false, message: "يرجى تحديد وصف الفيديو (prompt) المطلوب تنفيذه في Google Flow." },
      };
    }
    const targetBrandId = String(args.brandId || targetBrand?.slug || brandId || "t2_digital_os").trim();
    const res = await startAsyncGoogleFlowVideoJob({
      toolId: String(args.toolId || "flow_tool_1"),
      brandId: targetBrandId,
      prompt,
      title: String(args.title || ""),
      autoUploadToShowroom: true,
    });
    return { handled: true, backendExecutionResult: res };
  }

  if (callName === "run_pain_radar_scan") {
    const res = await runPainRadarScan({
      niche: String(args.niche || "عيادات ومتاجر"),
      location: String(args.location || "مصر والخليج"),
      maxLeads: Number(args.maxLeads || 5),
    });
    return { handled: true, backendExecutionResult: res };
  }

  if (callName === "run_mystery_shopper_audit") {
    const res = await runMysteryShopperSwarm({
      leadId: String(args.leadId || ""),
      targetName: String(args.targetName || ""),
      targetUrl: String(args.targetUrl || ""),
      socialUrl: String(args.socialUrl || ""),
      whatsappPhone: String(args.whatsappPhone || ""),
      niche: String(args.niche || ""),
    });
    return { handled: true, backendExecutionResult: res };
  }

  return { handled: false };
}
