import { analyzeMarketSymbol } from "../tradingAnalysisService";

export interface TradingOrWallToolInput {
  callName: string;
  args: Record<string, any>;
  persona: string;
  brandId: string;
  targetBrandName: string;
  message: string;
  unifiedBrands: any[];
  resolveBrandDynamically: (query: string, message: string, brands: any[]) => any;
}

export interface TradingOrWallToolOutput {
  backendExecutionResult: any;
  executedAction: any;
}

export async function executeTradingOrWallTool(
  input: TradingOrWallToolInput
): Promise<TradingOrWallToolOutput> {
  const {
    callName,
    args,
    persona,
    brandId,
    targetBrandName,
    message,
    unifiedBrands,
    resolveBrandDynamically,
  } = input;

  if (callName === "toggle_matrix_wall") {
    if (persona !== "tito") {
      return {
        backendExecutionResult: { success: false, error: "شاشة Matrix Wall متاحة للماستر تيتو فقط." },
        executedAction: null,
      };
    }
    const act = String(args.action || "open").toLowerCase() === "close" ? "close" : "open";
    return {
      backendExecutionResult: {
        success: true,
        message:
          act === "open"
            ? "أمرك يا ماستر تيتو، تم فتح شاشة Matrix Wall بملء الشاشة."
            : "تم إغلاق شاشة Matrix Wall والعودة لنواة جارفس.",
      },
      executedAction: { type: act === "open" ? "OPEN_MATRIX_WALL" : "CLOSE_MATRIX_WALL" },
    };
  }

  if (callName === "switch_workspace_scope") {
    if (persona !== "tito") {
      return {
        backendExecutionResult: { success: false, error: "التبديل للقيادة الشاملة متاح للماستر تيتو فقط." },
        executedAction: null,
      };
    }
    const scope = String(args.scope || "global").toLowerCase() === "brand" ? "brand" : "global";
    const resolvedScopeBrand =
      scope === "brand" && args.brandNameOrId
        ? resolveBrandDynamically(String(args.brandNameOrId), message, unifiedBrands)
        : null;
    const resolvedId = scope === "global" ? "__ALL__" : resolvedScopeBrand?.slug || resolvedScopeBrand?.id || brandId;
    return {
      backendExecutionResult: {
        success: true,
        scope,
        brandId: resolvedId,
        message:
          scope === "global"
            ? "أمرك يا ماستر، تم التبديل إلى وضع القيادة الشاملة لكل المنظومة."
            : `أمرك يا ماستر، تم فتح مساحة براند ${resolvedScopeBrand?.name || targetBrandName}.`,
      },
      executedAction: {
        type: "SWITCH_WORKSPACE_SCOPE",
        scope,
        brandId: resolvedId,
      },
    };
  }

  // analyze_market_technicals or open_live_trading_chart
  if (persona !== "tito") {
    return {
      backendExecutionResult: { success: false, error: "أداة التداول والتحليل الفني مخصصة للماستر تيتو فقط." },
      executedAction: null,
    };
  }

  try {
    const sym = String(args.symbol || "BTCUSDT").trim();
    const tf = String(args.interval || "1h").trim();
    const tech = await analyzeMarketSymbol(sym, tf);
    return {
      backendExecutionResult: {
        success: Boolean(tech.ok),
        ...tech,
        message: tech.signalSummaryAr || tech.error || "تم تجهيز بيانات الشارت",
      },
      executedAction: {
        type: "OPEN_TRADING_CHART",
        tab: "trading_desk",
        symbol: tech.symbol,
        interval: tech.interval,
        analysis: tech,
      },
    };
  } catch (err: any) {
    return {
      backendExecutionResult: { success: false, error: err?.message || "Trading analysis failed" },
      executedAction: null,
    };
  }
}
