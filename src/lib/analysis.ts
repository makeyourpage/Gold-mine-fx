import type { Candle } from "./market-types";

export type Verdict = "buy" | "sell" | "neutral";
export type IndicatorRead = { name: string; value: string; verdict: Verdict; note: string };
export type PatternHit = { name: string; bias: -1 | 0 | 1; strength: number; note: string; t: number };
export type SignalLabel = "STRONG BUY" | "BUY" | "WAIT" | "SELL" | "STRONG SELL";

export type TradePlan = {
  direction: "buy" | "sell" | "wait";
  entry: number;
  stop: number;
  tp1: number;
  tp2: number;
  tp3: number;
  riskDistance: number;
  buyAbove: number;
  sellBelow: number;
  note: string;
};

export type Analysis = {
  price: number;
  indicators: IndicatorRead[];
  techScore: number;
  patterns: PatternHit[];
  candleScore: number;
  candleRead: string;
  newsScore: number;
  score: number;
  signal: SignalLabel;
  confidence: number;
  atr: number;
  trend: "Uptrend" | "Downtrend" | "Sideways";
  levels: { pivot: number; r1: number; r2: number; s1: number; s2: number };
  plan: TradePlan;
};

const last = (a: number[]): number => a[a.length - 1] ?? 0;
const clamp = (n: number, lo = -1, hi = 1) => Math.max(lo, Math.min(hi, n));
const f2 = (n: number) => n.toFixed(2);

export function ema(values: number[], period: number): number[] {
  const k = 2 / (period + 1);
  const out: number[] = [];
  let prev = 0;
  values.forEach((v, i) => {
    prev = i === 0 ? v : v * k + prev * (1 - k);
    out.push(prev);
  });
  return out;
}

export function rsi(closes: number[], period = 14): number {
  if (closes.length <= period) return 50;
  let gain = 0;
  let loss = 0;
  for (let i = 1; i < closes.length; i++) {
    const d = (closes[i] ?? 0) - (closes[i - 1] ?? 0);
    const g = Math.max(d, 0);
    const l = Math.max(-d, 0);
    if (i <= period) {
      gain += g / period;
      loss += l / period;
    } else {
      gain = (gain * (period - 1) + g) / period;
      loss = (loss * (period - 1) + l) / period;
    }
  }
  if (loss === 0) return gain === 0 ? 50 : 100;
  return 100 - 100 / (1 + gain / loss);
}

export function atr(candles: Candle[], period = 14): number {
  let value = 0;
  let n = 0;
  for (let i = 1; i < candles.length; i++) {
    const c = candles[i];
    const p = candles[i - 1];
    if (!c || !p) continue;
    const tr = Math.max(c.h - c.l, Math.abs(c.h - p.c), Math.abs(c.l - p.c));
    n++;
    value = n <= period ? value + (tr - value) / n : (value * (period - 1) + tr) / period;
  }
  return value;
}

export function macd(closes: number[]): { hist: number; prevHist: number; line: number } {
  const fast = ema(closes, 12);
  const slow = ema(closes, 26);
  const line = fast.map((v, i) => v - (slow[i] ?? v));
  const signal = ema(line, 9);
  const hist = line.map((v, i) => v - (signal[i] ?? v));
  return { hist: last(hist), prevHist: hist[hist.length - 2] ?? 0, line: last(line) };
}

export function stochastic(candles: Candle[], period = 14, smooth = 3): { k: number; d: number } {
  const ks: number[] = [];
  for (let i = Math.max(period - 1, candles.length - smooth); i < candles.length; i++) {
    const win = candles.slice(i - period + 1, i + 1);
    const hi = Math.max(...win.map((c) => c.h));
    const lo = Math.min(...win.map((c) => c.l));
    const c = candles[i]?.c ?? lo;
    ks.push(hi === lo ? 50 : ((c - lo) / (hi - lo)) * 100);
  }
  const d = ks.length ? ks.reduce((s, v) => s + v, 0) / ks.length : 50;
  return { k: last(ks) || 50, d };
}

export function bollinger(closes: number[], period = 20, mult = 2) {
  const win = closes.slice(-period);
  const mid = win.reduce((s, v) => s + v, 0) / (win.length || 1);
  const sd = Math.sqrt(win.reduce((s, v) => s + (v - mid) ** 2, 0) / (win.length || 1));
  return { upper: mid + mult * sd, mid, lower: mid - mult * sd };
}

/** Candlestick pattern completed by the candle at index i, if any. */
export function patternAt(c: Candle[], i: number): PatternHit | null {
  const cur = c[i];
  const p1 = c[i - 1];
  const p2 = c[i - 2];
  if (!cur || !p1 || !p2) return null;
  const range = cur.h - cur.l;
  if (range <= 0) return null;
  const body = Math.abs(cur.c - cur.o);
  const up = cur.c > cur.o;
  const upper = cur.h - Math.max(cur.o, cur.c);
  const lower = Math.min(cur.o, cur.c) - cur.l;
  const ref = c[i - 6];
  const downtrend = ref ? p1.c < ref.c : false;
  const uptrend = ref ? p1.c > ref.c : false;
  const b1 = Math.abs(p1.c - p1.o);
  const b2 = Math.abs(p2.c - p2.o);
  const r1 = p1.h - p1.l || 1e-9;
  const hit = (name: string, bias: -1 | 0 | 1, strength: number, note: string): PatternHit => ({
    name,
    bias,
    strength,
    note,
    t: cur.t,
  });

  if (up && p1.c > p1.o && p2.c > p2.o && cur.c > p1.c && p1.c > p2.c && body > range * 0.55 && b1 > r1 * 0.55)
    return hit("Three White Soldiers", 1, 1, "Three strong green candles in a row. Buyers are firmly in control.");
  if (!up && p1.c < p1.o && p2.c < p2.o && cur.c < p1.c && p1.c < p2.c && body > range * 0.55 && b1 > r1 * 0.55)
    return hit("Three Black Crows", -1, 1, "Three strong red candles in a row. Sellers are firmly in control.");
  if (p2.c < p2.o && b1 < b2 * 0.4 && up && cur.c > (p2.o + p2.c) / 2 && body > b2 * 0.5)
    return hit("Morning Star", 1, 0.9, "A fall, a pause, then a strong green candle. Often marks a turn upward.");
  if (p2.c > p2.o && b1 < b2 * 0.4 && !up && cur.c < (p2.o + p2.c) / 2 && body > b2 * 0.5)
    return hit("Evening Star", -1, 0.9, "A rise, a pause, then a strong red candle. Often marks a turn downward.");
  if (up && p1.c < p1.o && cur.c >= p1.o && cur.o <= p1.c && body > b1)
    return hit("Bullish Engulfing", 1, 0.8, "A green candle swallowed the previous red one. Buyers took over.");
  if (!up && cur.c < cur.o && p1.c > p1.o && cur.o >= p1.c && cur.c <= p1.o && body > b1)
    return hit("Bearish Engulfing", -1, 0.8, "A red candle swallowed the previous green one. Sellers took over.");
  if (body > 0 && lower >= body * 2 && upper <= body * 0.6 && downtrend)
    return hit("Hammer", 1, 0.7, "Long lower wick after a drop. Sellers were rejected at the lows.");
  if (body > 0 && upper >= body * 2 && lower <= body * 0.6 && uptrend)
    return hit("Shooting Star", -1, 0.7, "Long upper wick after a rise. Buyers were rejected at the highs.");
  if (body >= range * 0.9)
    return up
      ? hit("Bullish Marubozu", 1, 0.6, "A full green candle with almost no wicks. Strong buying pressure.")
      : hit("Bearish Marubozu", -1, 0.6, "A full red candle with almost no wicks. Strong selling pressure.");
  if (body <= range * 0.1) return hit("Doji", 0, 0.3, "Open and close almost equal. The market is undecided.");
  if (cur.h < p1.h && cur.l > p1.l)
    return hit("Inside Bar", 0, 0.3, "The candle stayed inside the previous one. A breakout may follow.");
  return null;
}

function describeCandle(c: Candle, atrValue: number): string {
  const range = c.h - c.l;
  const body = Math.abs(c.c - c.o);
  const color = c.c > c.o ? "green" : c.c < c.o ? "red" : "flat";
  const size = atrValue > 0 && range > atrValue * 1.5 ? "large" : atrValue > 0 && range < atrValue * 0.5 ? "small" : "normal-sized";
  const upper = c.h - Math.max(c.o, c.c);
  const lower = Math.min(c.o, c.c) - c.l;
  let wick = "balanced wicks";
  if (upper > body && upper > lower * 1.5) wick = "a long upper wick (selling at the highs)";
  else if (lower > body && lower > upper * 1.5) wick = "a long lower wick (buying at the lows)";
  else if (range > 0 && body >= range * 0.75) wick = "almost no wicks (one side in full control)";
  return `Last closed candle was a ${size} ${color} candle with ${wick}.`;
}

export function analyze(candles: Candle[], newsScore: number): Analysis | null {
  if (candles.length < 35) return null;
  const closes = candles.map((c) => c.c);
  const price = last(closes);
  const e20 = last(ema(closes, 20));
  const e50 = last(ema(closes, 50));
  const e200 = candles.length >= 200 ? last(ema(closes, 200)) : null;
  const r = rsi(closes);
  const m = macd(closes);
  const st = stochastic(candles);
  const bb = bollinger(closes);
  const a = atr(candles);
  const mom = price - (closes[closes.length - 11] ?? price);

  const side = (cond: boolean): Verdict => (cond ? "buy" : "sell");
  const rows: (IndicatorRead & { w: number })[] = [
    { name: "EMA 20", value: f2(e20), verdict: side(price > e20), note: price > e20 ? "Price above short-term average" : "Price below short-term average", w: 1 },
    { name: "EMA 50", value: f2(e50), verdict: side(price > e50), note: price > e50 ? "Price above medium-term average" : "Price below medium-term average", w: 1.5 },
  ];
  if (e200 !== null)
    rows.push({ name: "EMA 200", value: f2(e200), verdict: side(price > e200), note: price > e200 ? "Long-term trend is up" : "Long-term trend is down", w: 1.5 });
  rows.push(
    { name: "EMA 20/50 cross", value: f2(e20 - e50), verdict: side(e20 > e50), note: e20 > e50 ? "Fast average above slow average" : "Fast average below slow average", w: 1.5 },
    {
      name: "RSI (14)",
      value: r.toFixed(1),
      verdict: r >= 70 ? "sell" : r <= 30 ? "buy" : r > 55 ? "buy" : r < 45 ? "sell" : "neutral",
      note: r >= 70 ? "Overbought, a pullback is likely" : r <= 30 ? "Oversold, a bounce is likely" : r > 55 ? "Buyers have momentum" : r < 45 ? "Sellers have momentum" : "No clear momentum",
      w: 1,
    },
    {
      name: "MACD (12,26,9)",
      value: f2(m.hist),
      verdict: m.hist > 0 ? "buy" : m.hist < 0 ? "sell" : "neutral",
      note: m.hist > 0 ? (m.hist > m.prevHist ? "Bullish and strengthening" : "Bullish but fading") : m.hist < m.prevHist ? "Bearish and strengthening" : "Bearish but fading",
      w: 1.5,
    },
    {
      name: "Stochastic (14,3)",
      value: st.k.toFixed(1),
      verdict: st.k >= 80 ? "sell" : st.k <= 20 ? "buy" : st.k > st.d ? "buy" : "sell",
      note: st.k >= 80 ? "Overbought zone" : st.k <= 20 ? "Oversold zone" : st.k > st.d ? "Turning up" : "Turning down",
      w: 1,
    },
    {
      name: "Bollinger Bands",
      value: `${f2(bb.lower)} – ${f2(bb.upper)}`,
      verdict: price > bb.upper ? "sell" : price < bb.lower ? "buy" : "neutral",
      note: price > bb.upper ? "Price stretched above the upper band" : price < bb.lower ? "Price stretched below the lower band" : price > bb.mid ? "Upper half of the band" : "Lower half of the band",
      w: 1,
    },
    {
      name: "Momentum (10)",
      value: `${mom >= 0 ? "+" : ""}${f2(mom)}`,
      verdict: mom > a * 0.1 ? "buy" : mom < -a * 0.1 ? "sell" : "neutral",
      note: mom > a * 0.1 ? "Higher than 10 candles ago" : mom < -a * 0.1 ? "Lower than 10 candles ago" : "Flat over 10 candles",
      w: 1,
    },
  );
  const totalW = rows.reduce((s, x) => s + x.w, 0);
  const techScore = rows.reduce((s, x) => s + x.w * (x.verdict === "buy" ? 1 : x.verdict === "sell" ? -1 : 0), 0) / totalW;
  const indicators: IndicatorRead[] = rows.map(({ name, value, verdict, note }) => ({ name, value, verdict, note }));

  const closed = candles.slice(0, -1);
  const patterns: PatternHit[] = [];
  let candleScore = 0;
  for (let age = 0; age < 5; age++) {
    const hit = patternAt(closed, closed.length - 1 - age);
    if (hit) {
      patterns.push(hit);
      candleScore += hit.bias * hit.strength * (1 - age * 0.18);
    }
  }
  const lastClosed = closed[closed.length - 1];
  if (lastClosed) candleScore += lastClosed.c > lastClosed.o ? 0.15 : lastClosed.c < lastClosed.o ? -0.15 : 0;
  candleScore = clamp(candleScore);
  const candleRead = lastClosed ? describeCandle(lastClosed, a) : "";

  const score = clamp(0.6 * techScore + 0.2 * candleScore + 0.2 * clamp(newsScore));
  const signal: SignalLabel =
    score >= 0.5 ? "STRONG BUY" : score >= 0.2 ? "BUY" : score <= -0.5 ? "STRONG SELL" : score <= -0.2 ? "SELL" : "WAIT";
  const confidence = Math.round(50 + Math.abs(score) * 50);

  const trend = e20 > e50 && price > e20 ? "Uptrend" : e20 < e50 && price < e20 ? "Downtrend" : "Sideways";

  const win = closed.slice(-24);
  const H = Math.max(...win.map((c) => c.h));
  const L = Math.min(...win.map((c) => c.l));
  const C = win[win.length - 1]?.c ?? price;
  const pivot = (H + L + C) / 3;
  const levels = { pivot, r1: 2 * pivot - L, s1: 2 * pivot - H, r2: pivot + (H - L), s2: pivot - (H - L) };

  const recent = closed.slice(-20);
  const buyAbove = Math.max(...recent.map((c) => c.h));
  const sellBelow = Math.min(...recent.map((c) => c.l));
  const riskDistance = Math.max(a * 1.5, 0.5);
  const direction = score >= 0.2 ? "buy" : score <= -0.2 ? "sell" : "wait";
  const dir = direction === "sell" ? -1 : 1;
  const plan: TradePlan = {
    direction,
    entry: price,
    stop: price - dir * riskDistance,
    tp1: price + dir * riskDistance,
    tp2: price + dir * riskDistance * 2,
    tp3: price + dir * riskDistance * 3,
    riskDistance,
    buyAbove,
    sellBelow,
    note:
      direction === "wait"
        ? "No clear edge right now. Wait for a breakout of the recent range before entering."
        : `${direction === "buy" ? "Buy" : "Sell"} at market. Move the stop to entry once the first target is hit.`,
  };

  return { price, indicators, techScore, patterns, candleScore, candleRead, newsScore: clamp(newsScore), score, signal, confidence, atr: a, trend, levels, plan };
}

export type CommentaryLine = {
  t: number;
  kind: "big-bull" | "bull" | "flat" | "bear" | "big-bear";
  text: string;
  price: number;
  change: number;
  tags: string[];
};

const PHRASES = {
  "big-bull": [
    "SIX! Gold smashes ${d} higher to {p}. Buyers hit it out of the park!",
    "Huge green candle! +${d} and gold races to {p}.",
    "Big hit from the buyers: gold jumps ${d} to {p}.",
  ],
  bull: [
    "Gold ticks up ${d} to {p}. Buyers keep the scoreboard moving.",
    "Steady push higher, +${d} to {p}.",
    "Green minute. Gold edges up ${d} to {p}.",
    "Buyers take a single: +${d}, now {p}.",
  ],
  flat: [
    "Dot ball. Gold holds at {p}, no real movement.",
    "Quiet minute, gold sits at {p}.",
    "Nothing in it. Gold unchanged near {p}.",
  ],
  bear: [
    "Gold slips ${d} to {p}. Sellers get one through.",
    "Red minute. Down ${d} to {p}.",
    "Sellers press, gold drops ${d} to {p}.",
    "A little pressure from the sellers: -${d}, now {p}.",
  ],
  "big-bear": [
    "WICKET! Gold tumbles ${d} to {p}. Sellers break through!",
    "Heavy red candle! -${d} and gold sinks to {p}.",
    "Sharp drop: gold loses ${d} in a minute, now {p}.",
  ],
} as const;

/** Minute-by-minute commentary from 1-minute candles, newest first. */
export function buildCommentary(minute: Candle[], count = 30): CommentaryLine[] {
  const closed = minute.slice(0, -1);
  if (closed.length < 20) return [];
  const a = atr(closed) || 0.5;
  const lines: CommentaryLine[] = [];
  const start = Math.max(15, closed.length - count);
  for (let i = closed.length - 1; i >= start; i--) {
    const c = closed[i];
    if (!c) continue;
    const change = c.c - c.o;
    const abs = Math.abs(change);
    const kind: CommentaryLine["kind"] =
      abs < a * 0.15 ? "flat" : change > 0 ? (abs > a * 1.6 ? "big-bull" : "bull") : abs > a * 1.6 ? "big-bear" : "bear";
    const options = PHRASES[kind];
    const template = options[Math.floor(c.t / 60_000) % options.length] ?? options[0];
    const text = template.replace("{d}", abs.toFixed(2)).replace("{p}", c.c.toFixed(2));

    const tags: string[] = [];
    const prior = closed.slice(Math.max(0, i - 30), i);
    if (prior.length >= 10) {
      if (c.h > Math.max(...prior.map((x) => x.h))) tags.push("New 30-min high");
      if (c.l < Math.min(...prior.map((x) => x.l))) tags.push("New 30-min low");
    }
    let streak = 1;
    const up = change > 0;
    while (streak < 8) {
      const prev = closed[i - streak];
      if (!prev || change === 0 || prev.c - prev.o > 0 !== up || prev.c === prev.o) break;
      streak++;
    }
    if (streak >= 3) tags.push(`${streak} ${up ? "green" : "red"} in a row`);
    const pat = patternAt(closed, i);
    if (pat && pat.bias !== 0) tags.push(pat.name);
    lines.push({ t: c.t, kind, text, price: c.c, change, tags });
  }
  return lines;
}

export function summarizeMinutes(minute: Candle[], span = 15) {
  const closed = minute.slice(0, -1).slice(-span);
  const first = closed[0];
  const end = closed[closed.length - 1];
  if (!first || !end) return null;
  const green = closed.filter((c) => c.c > c.o).length;
  const red = closed.filter((c) => c.c < c.o).length;
  const change = end.c - first.o;
  const verdict = change > 0 && green >= red ? "Buyers ahead" : change < 0 && red >= green ? "Sellers ahead" : "Evenly matched";
  return { change, green, red, verdict, span: closed.length };
}
