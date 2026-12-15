import {
  executeRealJarvisEcosystemAction,
  persistBrandUpdateAcrossEcosystem,
} from "../obsidianVaultService";
import { t2AgentApi, getT2AgentBaseUrl } from "../t2AgentApiClient";
import { getTitoStudioBaseUrl } from "../titoStudioApiClient";
import { runLiveEcosystemHealthProbe } from "../ecosystemConfigService";
import { createPaymobCheckoutSession } from "../paymobService";
import type { JarvisToolDispatchResult, JarvisToolExecutionContext } from "./types";

export async function executeAgentAndOpsTool(ctx: JarvisToolExecutionContext): Promise<JarvisToolDispatchResult> {
  const {
    callName,
    args,
    persona,
    brandId,
    targetBrand,
    message,
    unifiedBrands,
    ezzelClients,
    ai,
  } = ctx;

  if (callName === "update_bot_instructions") {
    const systemInstruction = String(args.systemInstruction || message).trim();
    const backendExecutionResult = await executeRealJarvisEcosystemAction({
      actionType: "UPDATE_BOT_INSTRUCTIONS",
      brandId,
      data: { systemInstruction },
    });
    return {
      handled: true,
      backendExecutionResult,
      executedAction: {
        type: "BOT_PROMPT_MUTATED",
        tab: "obsidian_graph",
        brandId,
        result: backendExecutionResult,
      },
    };
  }

  if (callName === "show_dynamic_widget") {
    const widgetType = String(args.widgetType || "analytics_kpis");
    const primaryBrand = targetBrand || unifiedBrands[0];
    const secondQuery = String(args.secondBrandNameOrId || "").trim().toLowerCase();
    const secondBrand = secondQuery
      ? unifiedBrands.find((b) =>
          String(b.id || "").toLowerCase() === secondQuery ||
          String(b.slug || "").toLowerCase() === secondQuery ||
          String(b.name || "").toLowerCase().includes(secondQuery)
        )
      : unifiedBrands.find((b) => b.id !== primaryBrand?.id) || unifiedBrands[1];

    const totalPosts = unifiedBrands.reduce((sum, b) => sum + (b.weekContentPlan?.length || 0), 0);
    const totalProducts = unifiedBrands.reduce((sum, b) => sum + (b.catalog?.length || 0), 0);

    const backendExecutionResult = {
      widgetType,
      brand: primaryBrand,
      secondBrand,
      portalUrl: primaryBrand ? `/client/${primaryBrand.slug || primaryBrand.id}` : "/client/tito_media",
      summary: {
        totalBrands: unifiedBrands.length,
        ezzelClientsCount: ezzelClients.length,
        totalPosts,
        totalProducts,
      },
    };
    return {
      handled: true,
      backendExecutionResult,
      executedAction: {
        type: "DYNAMIC_WIDGET",
        widgetType,
        brandId: primaryBrand?.id,
        data: backendExecutionResult,
      },
    };
  }

  if (callName === "whatsapp_to_content_loop") {
    const b: any = targetBrand || unifiedBrands[0];
    if (!b) return { handled: true };
    let generatedIdeas: any[] = [];
    const loopPrompt = `أنت مدير تسويق مصري ذكي. حلل طبيعة نشاط "${b.name}" (${b.businessType || "خدمات رقمية"}) وتوقّع أهم 3 أسئلة بيسألها العملاء على الواتساب يومياً، وحوّل كل سؤال إلى بوست تسويقي جاهز باللهجة المصرية.
أعد JSON فقط كمصفوفة: [{"question": "...", "hook": "...", "caption": "...", "contentType": "تصميم Feed (1:1)"}]`;
    for (const m of ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-flash-lite-latest"]) {
      try {
        const r = await ai.models.generateContent({
          model: m,
          contents: loopPrompt,
          config: { responseMimeType: "application/json" },
        });
        const parsed = JSON.parse((r.text || "").trim());
        if (Array.isArray(parsed)) {
          generatedIdeas = parsed;
          break;
        }
      } catch {}
    }

    let backendExecutionResult: any;
    if (generatedIdeas.length > 0) {
      const newPosts = generatedIdeas.map((idea, idx) => ({
        id: `wa_loop_${Date.now()}_${idx}`,
        day: `مقترح واتساب #${idx + 1}`,
        platform: "Instagram & Facebook (Meta Graph)",
        contentType: idea.contentType || "تصميم Feed (1:1)",
        hook: idea.hook,
        caption: idea.caption,
        sourceQuestion: idea.question,
        status: "scheduled",
      }));
      const nextPlan = [...newPosts, ...(b.weekContentPlan || [])].slice(0, 14);
      const updatedBrand = persistBrandUpdateAcrossEcosystem(b.id || b.slug, { weekContentPlan: nextPlan }) || {
        ...b,
        weekContentPlan: nextPlan,
      };
      backendExecutionResult = {
        widgetType: "whatsapp_insights",
        brand: updatedBrand,
        generatedPosts: newPosts,
      };
    } else {
      backendExecutionResult = {
        widgetType: "whatsapp_insights",
        brand: b,
        generatedPosts: [],
      };
    }

    return {
      handled: true,
      backendExecutionResult,
      executedAction: {
        type: "DYNAMIC_WIDGET",
        widgetType: "whatsapp_insights",
        brandId: b.id,
        data: backendExecutionResult,
      },
    };
  }

  if (callName === "t2_agent_enterprise_control") {
    const t2Action = String(args.action || "health_summary");
    const targetId = brandId || targetBrand?.id || "tito_media";
    let backendExecutionResult: any = null;
    try {
      if (t2Action === "pair_whatsapp") {
        backendExecutionResult = await executeRealJarvisEcosystemAction({
          actionType: "CONNECT_WHATSAPP_PAIRING",
          brandId: targetId,
          data: {
            brandNameOrId: String(args.brandNameOrId || targetBrand?.name || targetId),
            phone: String(args.phone || ""),
            confirmed: args.confirmed === true || args.confirmed === "true",
          },
        });
      } else if (t2Action === "toggle_pause") {
        backendExecutionResult = await t2AgentApi.togglePauseBot(targetId);
      } else if (t2Action === "send_reply" && args.phone && args.message) {
        backendExecutionResult = await t2AgentApi.sendManualReply(targetId, String(args.phone), String(args.message));
      } else if (t2Action === "trigger_reengagement") {
        backendExecutionResult = await t2AgentApi.triggerReEngagement(targetId, String(args.phone || "all"), args.message);
      } else if (t2Action === "generate_payment_link" && args.phone) {
        const serviceLabel = String(args.serviceName || "باقة خدمات");
        const amountVal = Number(args.amount) || 1000;
        const checkout = await createPaymobCheckoutSession({
          brandId: targetId,
          brandName: targetBrand?.name || targetId,
          planId: "custom_brand_order",
          customTitle: serviceLabel,
          amountEgp: amountVal,
          customerName: String(args.customerName || "عميلنا العزيز"),
          customerEmail: "client@t2-studio.app",
          customerPhone: String(args.phone),
        });
        const paymobUrl = checkout?.paymentUrl || "";
        let waDispatch: any = null;
        if (paymobUrl) {
          const payMsg = `أهلاً بك يا ${args.customerName || "فندم"} في ${targetBrand?.name || "خدماتنا"}! 💳\nرابط الدفع الآمن عبر Paymob لطلب (${serviceLabel}) بقيمة ${amountVal} ج.م:\n${paymobUrl}`;
          try {
            waDispatch = await t2AgentApi.sendManualReply(targetId, String(args.phone), payMsg);
          } catch {}
        }
        backendExecutionResult = {
          success: Boolean(paymobUrl),
          brandId: targetId,
          paymobUrl,
          orderId: checkout?.orderId,
          whatsappSent: Boolean(waDispatch),
          checkout,
          waDispatch,
        };
      } else if (t2Action === "start_broadcast" && args.message) {
        backendExecutionResult = await t2AgentApi.startWhatsAppBroadcast(targetId, {
          campaignName: String(args.campaignName || "حملة جارفس الذكية"),
          templateMessage: String(args.message),
          targetFilter: "all",
          enableAiParaphrase: true,
        });
      } else if (t2Action === "list_bookings") {
        backendExecutionResult = await t2AgentApi.getBookings(targetId);
      } else {
        backendExecutionResult = await t2AgentApi.getSystemHealth();
      }
    } catch (err: any) {
      backendExecutionResult = {
        ok: false,
        fallbackUsed: true,
        error: err?.message || "T2 Agent Enterprise API unreachable",
      };
    }
    return { handled: true, backendExecutionResult };
  }

  if (callName === "check_ecosystem_health") {
    const report = await runLiveEcosystemHealthProbe(
      getTitoStudioBaseUrl(),
      getT2AgentBaseUrl()
    );
    return {
      handled: true,
      backendExecutionResult: report,
      executedAction: {
        type: "DYNAMIC_WIDGET",
        widgetType: "ecosystem_health",
        data: report,
      },
    };
  }

  if (callName === "record_visitor_diagnostic") {
    let executedAction: any = null;
    if (persona === "visitor") {
      const visitorUpdate: any = {};
      if (typeof args.hasExistingBusiness === "boolean") visitorUpdate.hasExistingBusiness = args.hasExistingBusiness;
      if (typeof args.hasWebsite === "boolean") visitorUpdate.hasWebsite = args.hasWebsite;
      if (typeof args.hasSocialPages === "boolean") visitorUpdate.hasSocialPages = args.hasSocialPages;
      if (args.industry) visitorUpdate.industry = args.industry;
      if (args.businessName) visitorUpdate.businessName = args.businessName;
      if (args.phone) visitorUpdate.phone = args.phone;

      if (Object.keys(visitorUpdate).length > 0) {
        executedAction = {
          type: "VISITOR_DIAGNOSTIC_UPDATE",
          visitorUpdate,
        };
      }
    }
    return { handled: true, executedAction };
  }

  if (callName === "t2_agent_remote_execute") {
    if (persona === "visitor") {
      return {
        handled: true,
        backendExecutionResult: { success: false, message: "هذه الميزة متاحة للأعضاء والمديرين فقط. سجل دخولك أو فعّل التجربة المجانية أولاً." },
      };
    }
    try {
      const section = String(args.section || "crm").trim();
      let actionName = String(args.action || "get_status").trim();
      if (section === "brands" && (actionName === "create_brand" || actionName === "register")) {
        actionName = "create";
      }
      if (persona !== "tito" && (section === "admin" || args.isAdminAction)) {
        return {
          handled: true,
          backendExecutionResult: { success: false, message: "أوامر الإدارة العامة متاحة للمدير العام فقط." },
        };
      }
      const embedWindow = String(args.embedWindow || (section === "whatsapp" ? "qr" : section === "admin" ? "admin" : section === "brands" ? "catalog" : section)).trim();
      let agentBrandId = String(brandId || "clean_master");

      try {
        const healthRes: any = await t2AgentApi.getAllBrandsHealth();
        const list = Array.isArray(healthRes?.brands) ? healthRes.brands : Array.isArray(healthRes) ? healthRes : [];
        const needle = persona === "tito"
          ? String(args.brandNameOrId || targetBrand?.name || message || "").toLowerCase()
          : String(brandId || targetBrand?.name || "").toLowerCase();
        const matched = list.find((ab: any) =>
          String(ab.brandId || ab.id).toLowerCase() === String(brandId || "").toLowerCase() ||
          (persona === "tito" && (
            String(ab.brandId || ab.id).toLowerCase() === needle ||
            (ab.brandName && needle.includes(String(ab.brandName).toLowerCase()))
          )) ||
          (targetBrand?.name && String(ab.brandName || "").includes(targetBrand.name))
        );
        if (matched) agentBrandId = String(matched.brandId || matched.id);
      } catch {}

      let parsedPayload: Record<string, any> = {};
      if (args.payloadJson) {
        try { parsedPayload = JSON.parse(String(args.payloadJson)); } catch {}
      }

      if (section === "brands" && actionName === "create") {
        const rawSlug = String(parsedPayload.brandId || args.brandNameOrId || targetBrand?.slug || agentBrandId || "")
          .toLowerCase()
          .replace(/[^a-z0-9_]+/g, "_")
          .replace(/^_+|_+$/g, "");
        if (rawSlug && rawSlug !== "brand") agentBrandId = rawSlug;
        parsedPayload.brandId = agentBrandId;
        parsedPayload.name = parsedPayload.name || targetBrand?.name || args.brandNameOrId || agentBrandId;
      }

      let remoteRes: any;
      if (
        (section === "whatsapp" && ["pair_whatsapp", "connect_whatsapp", "request_pairing_code", "pair_phone"].includes(actionName)) ||
        actionName === "pair_whatsapp" ||
        actionName === "connect_whatsapp"
      ) {
        remoteRes = await executeRealJarvisEcosystemAction({
          actionType: "CONNECT_WHATSAPP_PAIRING",
          brandId: agentBrandId,
          data: {
            brandNameOrId: String(args.brandNameOrId || targetBrand?.name || agentBrandId),
            phone: String(parsedPayload.phone || parsedPayload.phoneNumber || args.phone || ""),
            confirmed: parsedPayload.confirmed === true || parsedPayload.confirmed === "true",
          },
        });
      } else if (actionName === "generate_payment_link" && (parsedPayload.phone || parsedPayload.customerPhone)) {
        const customerPhone = String(parsedPayload.phone || parsedPayload.customerPhone);
        const serviceLabel = String(parsedPayload.serviceName || "باقة خدمات");
        const amountVal = Number(parsedPayload.amount) || 1000;
        const checkout = await createPaymobCheckoutSession({
          brandId: agentBrandId,
          brandName: targetBrand?.name || agentBrandId,
          planId: "custom_brand_order",
          customTitle: serviceLabel,
          amountEgp: amountVal,
          customerName: String(parsedPayload.customerName || "عميلنا العزيز"),
          customerEmail: "client@t2-studio.app",
          customerPhone,
        });
        const paymobUrl = checkout?.paymentUrl || "";
        let waDispatch: any = null;
        if (paymobUrl) {
          const payMsg = `أهلاً بك يا ${parsedPayload.customerName || "فندم"} في ${targetBrand?.name || "خدماتنا"}! 💳\nرابط الدفع الآمن عبر Paymob لطلب (${serviceLabel}) بقيمة ${amountVal} ج.م:\n${paymobUrl}`;
          try {
            waDispatch = await t2AgentApi.sendManualReply(agentBrandId, customerPhone, payMsg);
          } catch {}
        }
        remoteRes = {
          success: Boolean(paymobUrl),
          brandId: agentBrandId,
          paymobUrl,
          orderId: checkout?.orderId,
          whatsappSent: Boolean(waDispatch),
          message: paymobUrl
            ? `تم إصدار رابط دفع Paymob لبراند (${agentBrandId}) وإرساله للعميل (${customerPhone}) عبر واتساب.`
            : "تعذر توليد رابط Paymob.",
        };
      } else {
        remoteRes = (persona === "tito" && args.isAdminAction)
          ? await t2AgentApi.executeExternalAdminAction(actionName, { brandId: agentBrandId, ...parsedPayload })
          : await t2AgentApi.executeExternalAction(agentBrandId, section, actionName, parsedPayload);
      }

      let brandApiKey: string | undefined;
      try {
        const keysRes: any = await t2AgentApi.getBrandKeys(agentBrandId);
        brandApiKey = keysRes?.apiKey || keysRes?.keys?.apiKey || keysRes?.data?.apiKey;
      } catch {}

      const embedUrl = t2AgentApi.buildAgentEmbedUrl(embedWindow, agentBrandId, brandApiKey);
      const backendExecutionResult = {
        success: true,
        brandId: agentBrandId,
        section,
        action: actionName,
        embedUrl,
        data: remoteRes,
        message: remoteRes?.message || `تم تنفيذ (${section}.${actionName}) في تيتو أجنت للبراند (${agentBrandId}) وتجهيز نافذة (${embedWindow})!`,
      };
      return {
        handled: true,
        backendExecutionResult,
        executedAction: {
          type: "AGENT_EMBED_VIEW",
          windowName: embedWindow,
          brandId: agentBrandId,
          embedUrl,
          actionExecuted: `${section}.${actionName}`,
          result: remoteRes,
        },
      };
    } catch (err: any) {
      return {
        handled: true,
        backendExecutionResult: { success: false, message: `تعذر تنفيذ أمر تيتو أجنت عن بُعد: ${err?.message}` },
      };
    }
  }

  return { handled: false };
}
