import { titoStudioApi } from "../titoStudioApiClient";

export function executeNavigateJarvisUiTool(params: {
  persona: string;
  args: Record<string, any>;
  brandId: string;
  targetBrand: any;
  message: string;
  unifiedBrands: any[];
  resolveBrandDynamically: (q: string, m: string, list: any[]) => any;
}): any {
  const { persona, args, brandId, targetBrand, message, unifiedBrands, resolveBrandDynamically } = params;
  if (persona === "visitor") return null;

  if (args.actionType === "SWITCH_BRAND") {
    const targetSwitch =
      persona === "tito" && args.brandNameOrId
        ? resolveBrandDynamically(String(args.brandNameOrId), message, unifiedBrands) || targetBrand
        : targetBrand;
    const switchId = targetSwitch?.slug || targetSwitch?.id || brandId;
    return {
      type: "SWITCH_BRAND",
      brandId: switchId,
      brandName: targetSwitch?.name || switchId,
      openHub: true,
    };
  }
  if (args.actionType === "OPEN_BRAND_SUPER_WINDOW") {
    return { type: "OPEN_BRAND_SUPER_WINDOW", brandId };
  }
  if (args.actionType === "OPEN_MODAL") {
    return {
      type: "OPEN_MODAL",
      modal: args.modal || "whatsapp_connect",
      brandId,
    };
  }
  if (args.actionType === "TOGGLE_BOT") {
    return {
      type: "TOGGLE_BOT",
      brandId,
      status: args.botStatus || "paused",
    };
  }
  return {
    type: "SWITCH_TAB",
    tab: args.tab || "obsidian_graph",
    brandId,
  };
}

export function resolveFallbackUiAction(params: {
  persona: string;
  message: string;
  resolvedBrand: any;
  selectedBrandId: string;
}): any {
  const { persona, message, resolvedBrand, selectedBrandId } = params;
  if (persona === "tito") {
    if (/صالة العرض|الاعتماد|showroom/i.test(message)) {
      const cid = String(resolvedBrand?.id || selectedBrandId || "1");
      return {
        type: "STUDIO_EMBED_VIEW",
        view: "showroom",
        clinicId: cid,
        embedUrl: titoStudioApi.buildStudioEmbedUrl("showroom", cid),
        actionExecuted: "ui.navigate",
      };
    }
    if (/استوديو المحتوى|افتح الاستوديو|generator/i.test(message)) {
      const cid = String(resolvedBrand?.id || selectedBrandId || "1");
      return {
        type: "STUDIO_EMBED_VIEW",
        view: "generator",
        clinicId: cid,
        embedUrl: titoStudioApi.buildStudioEmbedUrl("generator", cid),
        actionExecuted: "ui.navigate",
      };
    }
    if (/اقفل\s*(?:ال)?ماتركس|غلق\s*(?:ال)?ماتركس|اغلاق\s*(?:ال)?ماتركس|ارجع\s*(?:ل|إلى)?جارفس|matrix\s*close/i.test(message)) {
      return { type: "CLOSE_MATRIX_WALL" };
    }
    if (/ماتركس|matrix\s*wall|وول\s*ماتركس|شاشة\s*العمليات\s*الكاملة/i.test(message)) {
      return { type: "OPEN_MATRIX_WALL" };
    }
    if (/القيادة\s*الشاملة|الوضع\s*العام|كل\s*المنظومة|اطلع\s*من\s*البراند/i.test(message)) {
      return { type: "SWITCH_WORKSPACE_SCOPE", scope: "global", brandId: "__ALL__" };
    }
    if (/خريطة ذهنية|الخريطة الذهنية|mind\s*map/i.test(message)) {
      return {
        type: "SWITCH_TAB",
        tab: "mind_map",
        brandId: resolvedBrand?.id || selectedBrandId || "",
      };
    }
    if (/غرفة التداول|شارت|تداول|بيتكوين|BTCUSDT|XAUUSD|ذهب/i.test(message)) {
      return {
        type: "OPEN_TRADING_CHART",
        tab: "trading_desk",
        symbol: /XAU|ذهب/i.test(message) ? "XAUUSD" : /ETH/i.test(message) ? "ETHUSDT" : "BTCUSDT",
        interval: "1h",
      };
    }
    if (/افتح|افتحلي|افتح لى|اعرض|وريني|شغل|انقل/i.test(message) && resolvedBrand?.id) {
      return {
        type: "SWITCH_BRAND",
        brandId: resolvedBrand.slug || resolvedBrand.id,
        brandName: resolvedBrand.name,
        openHub: true,
      };
    }
  } else if (persona === "client" && /افتح|اعرض|وريني|لوحة|براندي/i.test(message) && resolvedBrand?.id) {
    return {
      type: "SWITCH_BRAND",
      brandId: resolvedBrand.slug || resolvedBrand.id,
      brandName: resolvedBrand.name,
      openHub: true,
    };
  }
  return null;
}
