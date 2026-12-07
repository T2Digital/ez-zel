export interface CandleBar {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface TechnicalAnalysisResult {
  ok: boolean;
  symbol: string;
  tvSymbol: string;
  interval: string;
  source: 'binance' | 'yahoo' | 'unavailable';
  lastPrice?: number;
  changePct?: number;
  highRange?: number;
  lowRange?: number;
  ema20?: number;
  ema50?: number;
  rsi14?: number;
  macd?: {
    line: number;
    signal: number;
    histogram: number;
  };
  supportLevels?: number[];
  resistanceLevels?: number[];
  trend?: 'BULLISH' | 'BEARISH' | 'NEUTRAL';
  signalSummaryAr?: string;
  candlesCount?: number;
  updatedAt: string;
  error?: string;
}

function calcEMA(values: number[], period: number): number[] {
  if (!values.length) return [];
  const k = 2 / (period + 1);
  const out: number[] = [values[0]];
  for (let i = 1; i < values.length; i++) {
    out.push(values[i] * k + out[i - 1] * (1 - k));
  }
  return out;
}

function calcRSI14(closes: number[]): number | undefined {
  if (closes.length < 16) return undefined;
  let gains = 0;
  let losses = 0;
  for (let i = 1; i <= 14; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) gains += diff;
    else losses -= diff;
  }
  let avgGain = gains / 14;
  let avgLoss = losses / 14;
  for (let i = 15; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;
    avgGain = (avgGain * 13 + gain) / 14;
    avgLoss = (avgLoss * 13 + loss) / 14;
  }
  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return Number((100 - 100 / (1 + rs)).toFixed(2));
}

function calcMACD(closes: number[]) {
  if (closes.length < 35) return undefined;
  const ema12 = calcEMA(closes, 12);
  const ema26 = calcEMA(closes, 26);
  const macdSeries = closes.map((_, i) => ema12[i] - ema26[i]);
  const signalSeries = calcEMA(macdSeries, 9);
  const lastIdx = closes.length - 1;
  const line = macdSeries[lastIdx];
  const signal = signalSeries[lastIdx];
  return {
    line: roundSmart(line),
    signal: roundSmart(signal),
    histogram: roundSmart(line - signal),
  };
}

function roundSmart(n: number): number {
  if (!Number.isFinite(n)) return 0;
  const abs = Math.abs(n);
  if (abs >= 100) return Number(n.toFixed(2));
  if (abs >= 1) return Number(n.toFixed(4));
  return Number(n.toFixed(6));
}

export function normalizeTradingSymbol(rawInput: string): {
  cleanSymbol: string;
  tvSymbol: string;
  binanceSymbol: string | null;
  yahooSymbol: string;
} {
  const raw = String(rawInput || 'BTCUSDT')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');

  const stripped = raw.includes(':') ? raw.split(':').pop() || raw : raw;

  if (/(GOLD|XAUUSD|XAU\/USD|الذهب)/.test(raw)) {
    return { cleanSymbol: 'XAUUSD', tvSymbol: 'OANDA:XAUUSD', binanceSymbol: null, yahooSymbol: 'GC=F' };
  }
  if (/(SILVER|XAGUSD|الفضة)/.test(raw)) {
    return { cleanSymbol: 'XAGUSD', tvSymbol: 'OANDA:XAGUSD', binanceSymbol: null, yahooSymbol: 'SI=F' };
  }
  if (/(EURUSD|EUR\/USD|يورو)/.test(raw)) {
    return { cleanSymbol: 'EURUSD', tvSymbol: 'FX:EURUSD', binanceSymbol: null, yahooSymbol: 'EURUSD=X' };
  }
  if (/(GBPUSD|GBP\/USD)/.test(raw)) {
    return { cleanSymbol: 'GBPUSD', tvSymbol: 'FX:GBPUSD', binanceSymbol: null, yahooSymbol: 'GBPUSD=X' };
  }
  if (/(US100|NAS100|NASDAQ|NDX)/.test(raw)) {
    return { cleanSymbol: 'NAS100', tvSymbol: 'NASDAQ:NDX', binanceSymbol: null, yahooSymbol: 'NQ=F' };
  }
  if (/(SPX|SP500|US500)/.test(raw)) {
    return { cleanSymbol: 'SPX', tvSymbol: 'SP:SPX', binanceSymbol: null, yahooSymbol: '^GSPC' };
  }
  if (/(BITCOIN|BTC|بيتكوين)/.test(stripped)) {
    const sym = stripped.endsWith('USDT') ? stripped : 'BTCUSDT';
    return { cleanSymbol: sym, tvSymbol: `BINANCE:${sym}`, binanceSymbol: sym, yahooSymbol: 'BTC-USD' };
  }
  if (/(ETH|ETHEREUM|ايثريوم)/.test(stripped)) {
    const sym = stripped.endsWith('USDT') ? stripped : 'ETHUSDT';
    return { cleanSymbol: sym, tvSymbol: `BINANCE:${sym}`, binanceSymbol: sym, yahooSymbol: 'ETH-USD' };
  }
  if (/(SOL|SOLANA|سولانا)/.test(stripped)) {
    const sym = stripped.endsWith('USDT') ? stripped : 'SOLUSDT';
    return { cleanSymbol: sym, tvSymbol: `BINANCE:${sym}`, binanceSymbol: sym, yahooSymbol: 'SOL-USD' };
  }

  const cryptoCandidate = stripped.replace('/', '');
  if (cryptoCandidate.endsWith('USDT') || cryptoCandidate.endsWith('BUSD') || cryptoCandidate.endsWith('USDC')) {
    return {
      cleanSymbol: cryptoCandidate,
      tvSymbol: `BINANCE:${cryptoCandidate}`,
      binanceSymbol: cryptoCandidate,
      yahooSymbol: `${cryptoCandidate.replace(/(USDT|BUSD|USDC)$/, '')}-USD`,
    };
  }
  if (/^[A-Z]{2,6}$/.test(cryptoCandidate)) {
    return {
      cleanSymbol: cryptoCandidate,
      tvSymbol: cryptoCandidate,
      binanceSymbol: `${cryptoCandidate}USDT`,
      yahooSymbol: cryptoCandidate,
    };
  }
  return {
    cleanSymbol: cryptoCandidate || 'BTCUSDT',
    tvSymbol: raw.includes(':') ? raw : `BINANCE:${cryptoCandidate || 'BTCUSDT'}`,
    binanceSymbol: `${cryptoCandidate || 'BTCUSDT'}`,
    yahooSymbol: cryptoCandidate || 'BTC-USD',
  };
}

function mapIntervalForYahoo(interval: string): { yfInterval: string; yfRange: string } {
  switch (interval) {
    case '15m':
      return { yfInterval: '15m', yfRange: '5d' };
    case '1h':
      return { yfInterval: '1h', yfRange: '1mo' };
    case '4h':
      return { yfInterval: '1h', yfRange: '3mo' };
    case '1d':
    default:
      return { yfInterval: '1d', yfRange: '6mo' };
  }
}

async function fetchBinanceCandles(symbol: string, interval: string): Promise<CandleBar[]> {
  const validInterval = ['15m', '1h', '4h', '1d'].includes(interval) ? interval : '1h';
  const hosts = ['https://data-api.binance.vision', 'https://api.binance.com'];
  let lastErr: any = null;
  for (const host of hosts) {
    try {
      const url = `${host}/api/v3/klines?symbol=${encodeURIComponent(symbol)}&interval=${encodeURIComponent(validInterval)}&limit=120`;
      const resp = await fetch(url, { signal: AbortSignal.timeout(7000) });
      if (!resp.ok) {
        lastErr = new Error(`HTTP ${resp.status}`);
        continue;
      }
      const rows = (await resp.json()) as any[];
      if (!Array.isArray(rows) || rows.length < 20) {
        lastErr = new Error('Insufficient klines');
        continue;
      }
      return rows.map((r) => ({
        time: Number(r[0]),
        open: Number(r[1]),
        high: Number(r[2]),
        low: Number(r[3]),
        close: Number(r[4]),
        volume: Number(r[5]),
      }));
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error('Binance API unreachable');
}

async function fetchYahooCandles(yahooSymbol: string, interval: string): Promise<CandleBar[]> {
  const { yfInterval, yfRange } = mapIntervalForYahoo(interval);
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSymbol)}?interval=${yfInterval}&range=${yfRange}`;
  const resp = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0' },
    signal: AbortSignal.timeout(7000),
  });
  if (!resp.ok) throw new Error(`Yahoo Finance HTTP ${resp.status}`);
  const data: any = await resp.json();
  const result = data?.chart?.result?.[0];
  const timestamps: number[] = result?.timestamp || [];
  const quote = result?.indicators?.quote?.[0] || {};
  const candles: CandleBar[] = [];
  for (let i = 0; i < timestamps.length; i++) {
    const close = Number(quote.close?.[i]);
    const open = Number(quote.open?.[i]);
    const high = Number(quote.high?.[i]);
    const low = Number(quote.low?.[i]);
    if (Number.isFinite(close) && Number.isFinite(high) && Number.isFinite(low)) {
      candles.push({
        time: timestamps[i] * 1000,
        open: Number.isFinite(open) ? open : close,
        high,
        low,
        close,
        volume: Number(quote.volume?.[i]) || 0,
      });
    }
  }
  if (candles.length < 20) throw new Error('Insufficient Yahoo candles');
  return candles;
}

export async function analyzeMarketSymbol(rawSymbol: string, rawInterval = '1h'): Promise<TechnicalAnalysisResult> {
  const interval = ['15m', '1h', '4h', '1d'].includes(String(rawInterval).toLowerCase())
    ? String(rawInterval).toLowerCase()
    : '1h';
  const norm = normalizeTradingSymbol(rawSymbol);
  const nowIso = new Date().toISOString();

  let candles: CandleBar[] = [];
  let source: 'binance' | 'yahoo' = 'binance';

  try {
    if (norm.binanceSymbol) {
      try {
        candles = await fetchBinanceCandles(norm.binanceSymbol, interval);
        source = 'binance';
      } catch {
        candles = await fetchYahooCandles(norm.yahooSymbol, interval);
        source = 'yahoo';
      }
    } else {
      candles = await fetchYahooCandles(norm.yahooSymbol, interval);
      source = 'yahoo';
    }
  } catch (err: any) {
    return {
      ok: false,
      symbol: norm.cleanSymbol,
      tvSymbol: norm.tvSymbol,
      interval,
      source: 'unavailable',
      updatedAt: nowIso,
      error: err?.message || 'تعذر جلب بيانات السوق الحية حالياً',
    };
  }

  const closes = candles.map((c) => c.close);
  const lastCandle = candles[candles.length - 1];
  const prevRefIdx = Math.max(0, candles.length - 25);
  const refClose = candles[prevRefIdx].close || lastCandle.open || lastCandle.close;
  const changePct = refClose ? Number((((lastCandle.close - refClose) / refClose) * 100).toFixed(2)) : 0;

  const recent24 = candles.slice(-24);
  const recent60 = candles.slice(-60);
  const high24 = Math.max(...recent24.map((c) => c.high));
  const low24 = Math.min(...recent24.map((c) => c.low));
  const high60 = Math.max(...recent60.map((c) => c.high));
  const low60 = Math.min(...recent60.map((c) => c.low));

  const ema20Series = calcEMA(closes, 20);
  const ema50Series = calcEMA(closes, 50);
  const ema20 = roundSmart(ema20Series[ema20Series.length - 1]);
  const ema50 = roundSmart(ema50Series[ema50Series.length - 1]);
  const rsi14 = calcRSI14(closes);
  const macd = calcMACD(closes);

  let bullScore = 0;
  if (lastCandle.close > ema20) bullScore += 1;
  else bullScore -= 1;
  if (ema20 > ema50) bullScore += 1;
  else bullScore -= 1;
  if (macd && macd.histogram > 0) bullScore += 1;
  else if (macd && macd.histogram < 0) bullScore -= 1;
  if (rsi14 !== undefined) {
    if (rsi14 > 54 && rsi14 < 72) bullScore += 1;
    else if (rsi14 < 46 && rsi14 > 28) bullScore -= 1;
  }

  const trend: 'BULLISH' | 'BEARISH' | 'NEUTRAL' =
    bullScore >= 2 ? 'BULLISH' : bullScore <= -2 ? 'BEARISH' : 'NEUTRAL';

  const rsiState =
    rsi14 === undefined
      ? 'غير متاح'
      : rsi14 >= 70
        ? `تشبع شرائي (${rsi14})`
        : rsi14 <= 30
          ? `تشبع بيعي (${rsi14})`
          : `منطقة متوازنة (${rsi14})`;

  const trendLabelAr = trend === 'BULLISH' ? 'صاعد (Bullish)' : trend === 'BEARISH' ? 'هابط (Bearish)' : 'عرضي متذبذب (Neutral)';

  const signalSummaryAr =
    `تحليل ${norm.cleanSymbol} (${interval}): السعر الحالي ${roundSmart(lastCandle.close)} بتغير ${changePct >= 0 ? '+' : ''}${changePct}%. ` +
    `الاتجاه الفني العام: ${trendLabelAr}. ` +
    `مؤشر القوة النسبية RSI-14 في حالة ${rsiState}، والمتوسطات EMA20 (${ema20}) مقابل EMA50 (${ema50}). ` +
    `الدعم الأقرب: ${roundSmart(low24)} ثم ${roundSmart(low60)} | المقاومة الأقرب: ${roundSmart(high24)} ثم ${roundSmart(high60)}. ` +
    `(ملاحظة: قراءة فنية آلية للمساعدة في القرار ولا تُعد توصية استثمارية ملزمة).`;

  return {
    ok: true,
    symbol: norm.cleanSymbol,
    tvSymbol: norm.tvSymbol,
    interval,
    source,
    lastPrice: roundSmart(lastCandle.close),
    changePct,
    highRange: roundSmart(high60),
    lowRange: roundSmart(low60),
    ema20,
    ema50,
    rsi14,
    macd,
    supportLevels: [roundSmart(low24), roundSmart(low60)],
    resistanceLevels: [roundSmart(high24), roundSmart(high60)],
    trend,
    signalSummaryAr,
    candlesCount: candles.length,
    updatedAt: nowIso,
  };
}
