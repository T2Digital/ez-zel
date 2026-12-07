import React, { useState, useEffect, useCallback } from 'react';
import { TrendingUp, TrendingDown, Minus, RefreshCw, Sparkles, ShieldAlert, Activity } from 'lucide-react';
import { TradingViewChart } from '../chat/TradingViewChart';
import { getAdminAuthHeaders } from '../../services/adminIdentity';
import type { TechnicalAnalysisResult } from '../../services/tradingAnalysisService';

interface JarvisTradingDeskProps {
  initialSymbol?: string;
  initialInterval?: string;
  initialAnalysis?: TechnicalAnalysisResult | null;
  onSendCommand: (cmd: string) => void;
}

const PRESET_MARKETS = [
  { id: 'BTCUSDT', label: 'BTC / USDT', tv: 'BINANCE:BTCUSDT' },
  { id: 'ETHUSDT', label: 'ETH / USDT', tv: 'BINANCE:ETHUSDT' },
  { id: 'SOLUSDT', label: 'SOL / USDT', tv: 'BINANCE:SOLUSDT' },
  { id: 'XAUUSD', label: 'الذهب XAUUSD', tv: 'OANDA:XAUUSD' },
  { id: 'EURUSD', label: 'يورو/دولار EURUSD', tv: 'FX:EURUSD' },
  { id: 'NAS100', label: 'نازداك NAS100', tv: 'NASDAQ:NDX' },
];

const TIMEFRAMES = [
  { id: '15m', tv: '15', label: '15 دقيقة' },
  { id: '1h', tv: '60', label: 'ساعة 1H' },
  { id: '4h', tv: '240', label: '4 ساعات' },
  { id: '1d', tv: 'D', label: 'يومي 1D' },
];

export const JarvisTradingDesk: React.FC<JarvisTradingDeskProps> = ({
  initialSymbol = 'BTCUSDT',
  initialInterval = '1h',
  initialAnalysis = null,
  onSendCommand,
}) => {
  const [symbol, setSymbol] = useState(initialSymbol);
  const [customInput, setCustomInput] = useState('');
  const [interval, setInterval] = useState(initialInterval);
  const [analysis, setAnalysis] = useState<TechnicalAnalysisResult | null>(initialAnalysis);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (initialSymbol) setSymbol(initialSymbol);
  }, [initialSymbol]);

  useEffect(() => {
    if (initialInterval) setInterval(initialInterval);
  }, [initialInterval]);

  useEffect(() => {
    if (initialAnalysis) setAnalysis(initialAnalysis);
  }, [initialAnalysis]);

  const fetchTechnicals = useCallback(async (targetSym: string, targetInt: string) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const headers = await getAdminAuthHeaders();
      const resp = await fetch(
        `/api/trading/analyze?symbol=${encodeURIComponent(targetSym)}&interval=${encodeURIComponent(targetInt)}`,
        { credentials: 'include', headers }
      );
      const data = await resp.json().catch(() => null);
      if (!resp.ok || !data?.ok) {
        setErrorMsg(data?.error || 'تعذر جلب التحليل الفني حالياً');
        if (data) setAnalysis(data);
      } else {
        setAnalysis(data);
      }
    } catch (e: any) {
      setErrorMsg(e?.message || 'خطأ في الاتصال بمحرك التحليل');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchTechnicals(symbol, interval);
  }, [symbol, interval, fetchTechnicals]);

  const activePreset = PRESET_MARKETS.find((p) => p.id === symbol);
  const tvSymbol = analysis?.tvSymbol || activePreset?.tv || `BINANCE:${symbol}`;
  const tvInterval = TIMEFRAMES.find((t) => t.id === interval)?.tv || '60';

  const trendBadge =
    analysis?.trend === 'BULLISH'
      ? { label: 'اتجاه صاعد BULLISH', cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40', Icon: TrendingUp }
      : analysis?.trend === 'BEARISH'
        ? { label: 'اتجاه هابط BEARISH', cls: 'bg-rose-500/20 text-rose-300 border-rose-400/40', Icon: TrendingDown }
        : { label: 'اتجاه عرضي NEUTRAL', cls: 'bg-amber-500/20 text-amber-300 border-amber-400/40', Icon: Minus };

  const TrendIcon = trendBadge.Icon;

  return (
    <div className="relative w-full rounded-3xl border border-amber-400/35 bg-[#030814]/95 p-4 md:p-5 text-right font-['Cairo'] shadow-[0_0_50px_rgba(245,158,11,0.12)] space-y-4">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center text-amber-300">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm md:text-base font-black text-white flex items-center gap-2">
              <span>غرفة التداول الحية — ماستر تيتو</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500/20 text-amber-200 border border-amber-400/35">
                ADMIN EXCLUSIVE
              </span>
            </h3>
            <p className="text-[11px] text-slate-400">
              شارت TradingView تفاعلي لحظي + تحليل فني حقيقي من السوق (EMA20/50, RSI-14, MACD, دعوم ومقاومات).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {TIMEFRAMES.map((tf) => (
            <button
              key={tf.id}
              type="button"
              onClick={() => setInterval(tf.id)}
              className={`px-2.5 py-1 rounded-xl text-[10px] font-black border transition cursor-pointer ${
                interval === tf.id
                  ? 'bg-amber-400 text-slate-950 border-amber-300'
                  : 'bg-white/[0.04] text-slate-300 border-white/10 hover:border-amber-400/40'
              }`}
            >
              {tf.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => void fetchTechnicals(symbol, interval)}
            disabled={loading}
            className="p-1.5 rounded-xl bg-white/[0.06] border border-white/15 text-slate-200 hover:bg-amber-500/20 cursor-pointer disabled:opacity-50"
            title="تحديث القراءة الفنية"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-amber-300' : ''}`} />
          </button>
        </div>
      </div>

      {/* Market Selector Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {PRESET_MARKETS.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setSymbol(m.id)}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-black border transition cursor-pointer ${
                symbol === m.id
                  ? 'bg-sky-500/25 text-sky-200 border-sky-400'
                  : 'bg-slate-900/80 text-slate-300 border-white/10 hover:border-sky-400/40'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (customInput.trim()) {
              setSymbol(customInput.trim().toUpperCase());
              setCustomInput('');
            }
          }}
          className="flex items-center gap-1.5"
        >
          <input
            type="text"
            value={customInput}
            onChange={(e) => setCustomInput(e.target.value)}
            placeholder="رمز مخصص (مثل XRPUSDT)"
            className="bg-black/40 border border-white/15 rounded-xl px-3 py-1.5 text-[11px] text-white placeholder-slate-400 focus:outline-none focus:border-amber-400 w-44"
          />
          <button
            type="submit"
            className="px-3 py-1.5 rounded-xl bg-amber-400 text-slate-950 text-[11px] font-black cursor-pointer hover:bg-amber-300"
          >
            عرض
          </button>
        </form>
      </div>

      {/* Chart + Technical Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        <div className="xl:col-span-8">
          <TradingViewChart
            card={{
              symbol: tvSymbol,
              interval: tvInterval,
              theme: 'dark',
              showToolbar: true,
              heightClass: 'w-full h-[500px]',
              locale: 'ar_AE',
            }}
          />
        </div>

        <div className="xl:col-span-4 flex flex-col gap-3">
          <div className="rounded-2xl border border-white/10 bg-slate-900/80 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-white">قراءة السوق الفورية</span>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border flex items-center gap-1 ${trendBadge.cls}`}>
                <TrendIcon className="w-3 h-3" />
                <span>{trendBadge.label}</span>
              </span>
            </div>

            {analysis?.ok ? (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <div className="p-2.5 rounded-xl bg-black/35 border border-white/10">
                    <div className="text-[10px] text-slate-400">السعر الحي ({analysis.symbol})</div>
                    <div className="text-base font-black text-white font-mono">{analysis.lastPrice}</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-black/35 border border-white/10">
                    <div className="text-[10px] text-slate-400">التغير النسبي</div>
                    <div
                      className={`text-base font-black font-mono ${
                        (analysis.changePct || 0) >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {(analysis.changePct || 0) >= 0 ? '+' : ''}
                      {analysis.changePct}%
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-black/35 border border-white/10">
                    <div className="text-[10px] text-slate-400">RSI (14)</div>
                    <div className="text-sm font-black text-amber-300 font-mono">{analysis.rsi14 ?? '--'}</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-black/35 border border-white/10">
                    <div className="text-[10px] text-slate-400">MACD Hist</div>
                    <div
                      className={`text-sm font-black font-mono ${
                        (analysis.macd?.histogram || 0) >= 0 ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      {analysis.macd?.histogram ?? '--'}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-black/35 border border-white/10">
                    <div className="text-[10px] text-slate-400">EMA 20 / EMA 50</div>
                    <div className="text-[11px] font-black text-sky-300 font-mono">
                      {analysis.ema20} / {analysis.ema50}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-black/35 border border-white/10">
                    <div className="text-[10px] text-slate-400">الدعم / المقاومة</div>
                    <div className="text-[11px] font-black text-slate-200 font-mono">
                      {analysis.supportLevels?.[0]} / {analysis.resistanceLevels?.[0]}
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-amber-500/[0.06] border border-amber-400/20 text-[11px] leading-relaxed text-slate-200">
                  {analysis.signalSummaryAr}
                </div>
              </>
            ) : (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-400/30 text-xs text-rose-200 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{errorMsg || 'جاري تحميل البيانات الفنية الحية...'}</span>
              </div>
            )}

            <button
              type="button"
              onClick={() =>
                onSendCommand(
                  `يا جارفس حلل لي عملة ${symbol} على فريم ${interval} بناءً على المؤشرات الحية وهل الزخم الحالي يدعم الدخول أو الانتظار`
                )
              }
              className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-amber-500/25 to-orange-500/25 border border-amber-400/45 text-amber-100 text-xs font-black flex items-center justify-center gap-2 hover:brightness-110 cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-amber-300" />
              <span>اسأل جارفس عن سيناريو الدخول والخروج</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
