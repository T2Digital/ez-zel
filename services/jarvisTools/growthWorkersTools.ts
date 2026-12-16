import { runGoogleFlowVideoJob } from "../virtualComputerService";
import { runPainRadarScan } from "../painRadarService";
import { runMysteryShopperSwarm } from "../mysteryShopperSwarmService";
import type { JarvisToolDispatchResult, JarvisToolExecutionContext } from "./types";

export async function executeGrowthWorkersTool(
  ctx: JarvisToolExecutionContext
): Promise<JarvisToolDispatchResult> {
  const { callName, args, persona, brandId, targetBrand } = ctx;

  if (
    callName !== "run_google_flow_video" &&
    callName !== "run_pain_radar_scan" &&
    callName !== "run_mystery_shopper_audit"
  ) {
    return { handled: false };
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
