import type { Express } from "express";
import { verifyAdminRequest } from "../services/serverAdminAuth";
import { analyzeMarketSymbol } from "../services/tradingAnalysisService";

export function registerTradingRoutes(app: Express): void {
  // Strictly gated to Master Admin Tito (returns 403 for visitors/clients)
  app.get("/api/trading/analyze", async (req, res) => {
    try {
      const auth = await verifyAdminRequest(req);
      if (!auth.ok) {
        return res.status(403).json({
          ok: false,
          error: "غرفة التداول والتحليل الفني مخصصة حصرياً للماستر تيتو",
        });
      }
      const symbol = String(req.query?.symbol || "BTCUSDT").trim();
      const interval = String(req.query?.interval || "1h").trim();
      const analysis = await analyzeMarketSymbol(symbol, interval);
      return res.status(analysis.ok ? 200 : 502).json(analysis);
    } catch (e: any) {
      return res.status(500).json({ ok: false, error: e?.message || "Trading analysis failed" });
    }
  });

  app.get("/api/trading/watchlist", async (req, res) => {
    try {
      const auth = await verifyAdminRequest(req);
      if (!auth.ok) {
        return res.status(403).json({ ok: false, error: "Admin access required" });
      }
      const interval = String(req.query?.interval || "1h").trim();
      const rawSymbols = String(req.query?.symbols || "BTCUSDT,ETHUSDT,SOLUSDT,XAUUSD,EURUSD")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 6);

      const items = await Promise.all(rawSymbols.map((sym) => analyzeMarketSymbol(sym, interval)));
      return res.json({ ok: true, interval, items, updatedAt: new Date().toISOString() });
    } catch (e: any) {
      return res.status(500).json({ ok: false, error: e?.message || "Watchlist analysis failed" });
    }
  });
}
