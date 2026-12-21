import { runGoogleFlowVideoJob } from "../virtualComputerService";
import { runPainRadarScan } from "../painRadarService";
import { runMysteryShopperSwarm } from "../mysteryShopperSwarmService";
import { launchFourSplitAdCampaign } from "../growthAgencyEngine";
import { runGoogleSeoAndGa4Audit, submitSitemapToSearchConsole } from "../googleSeoGrowthAgent";
import type { JarvisToolDispatchResult, JarvisToolExecutionContext } from "./types";

export async function executeGrowthWorkersTool(
  ctx: JarvisToolExecutionContext
): Promise<JarvisToolDispatchResult> {
  const { callName, args, persona, brandId, targetBrand } = ctx;

  if (
    callName !== "run_google_flow_video" &&
    callName !== "run_pain_radar_scan" &&
    callName !== "run_mystery_shopper_audit" &&
    callName !== "launch_four_split_ad_campaign" &&
    callName !== "run_google_seo_ga4_agent"
  ) {
    return { handled: false };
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
    const res = await runGoogleFlowVideoJob({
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
