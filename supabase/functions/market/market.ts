import { isMarketOpen } from "./market-hours.ts";
import { scoreHeadline } from "./news-sentiment.ts";
import {
  TIMEFRAMES,
  type CalendarEvent,
  type Candle,
  type CandlesResult,
  type Headline,
  type Impact,
  type NewsResult,
  type Quote,
  type QuoteResult,
  type TimeframeId,
} from "./market-types.ts";

const UA = "Mozilla/5.0 (compatible; GoldSignalLive/1.0)";

// Short-lived per-instance cache so many visitors don't multiply upstream requests.
const cache = new Map<string, { at: number; value: unknown }>();
async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value as T;
  const value = await load();
  cache.set(key, { at: Date.now(), value });
  return value;
}

async function get(url: string, timeoutMs = 8000): Promise<Response> {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "application/json, text/xml, */*" },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`${new URL(url).hostname} responded ${res.status}`);
  return res;
}

// ---------- Live price ----------

async function swissquoteQuote(): Promise<Quote> {
  const data = (await (
    await get("https://forex-data-feed.swissquote.com/public-quotes/bboquotes/instrument/XAU/USD", 5000)
  ).json()) as { spreadProfilePrices?: { bid?: number; ask?: number }[]; ts?: number }[];
  const first = data[0];
  const prices = first?.spreadProfilePrices ?? [];
  const p = prices[prices.length - 1];
  if (!p || typeof p.bid !== "number" || typeof p.ask !== "number") throw new Error("Swissquote sent no price");
  return { bid: p.bid, ask: p.ask, mid: (p.bid + p.ask) / 2, ts: first?.ts ?? Date.now(), source: "Swissquote spot" };
}

async function goldApiQuote(): Promise<Quote> {
  const data = (await (await get("https://api.gold-api.com/price/XAU", 5000)).json()) as {
    price?: number;
    updatedAt?: string;
  };
  if (typeof data.price !== "number") throw new Error("gold-api sent no price");
  const ts = data.updatedAt ? Date.parse(data.updatedAt) : Date.now();
  return { bid: data.price, ask: data.price, mid: data.price, ts: Number.isFinite(ts) ? ts : Date.now(), source: "gold-api.com" };
}

async function loadQuote(): Promise<Quote> {
  try {
    return await swissquoteQuote();
  } catch (first) {
    console.error("Swissquote quote failed", first);
    return goldApiQuote();
  }
}

export async function fetchQuote(): Promise<QuoteResult> {
  try {
    return { quote: await cached("quote", 900, loadQuote), error: null };
  } catch (e) {
    console.error("Gold quote failed", e);
    return { quote: null, error: "The live gold price feed is not responding." };
  }
}

// ---------- Candles ----------

type Provider = { name: string; load: (tf: TimeframeId) => Promise<Candle[]> };
const num = (v: unknown) => Number(v);

const OKX_BAR: Record<TimeframeId, string> = { "1m": "1m", "5m": "5m", "15m": "15m", "30m": "30m", "1h": "1H", "4h": "4H", "1d": "1Dutc" };
const BYBIT_BAR: Record<TimeframeId, string> = { "1m": "1", "5m": "5", "15m": "15", "30m": "30", "1h": "60", "4h": "240", "1d": "D" };

const providers: Provider[] = [
  {
    name: "OKX gold",
    load: async (tf) => {
      const j = (await (
        await get(`https://www.okx.com/api/v5/market/candles?instId=XAU-USDT-SWAP&bar=${OKX_BAR[tf]}&limit=300`)
      ).json()) as { data?: string[][] };
      return (j.data ?? []).map((r) => ({ t: num(r[0]), o: num(r[1]), h: num(r[2]), l: num(r[3]), c: num(r[4]) })).reverse();
    },
  },
  {
    name: "Bybit gold",
    load: async (tf) => {
      const j = (await (
        await get(`https://api.bybit.com/v5/market/kline?category=linear&symbol=XAUUSDT&interval=${BYBIT_BAR[tf]}&limit=300`)
      ).json()) as { result?: { list?: string[][] } };
      return (j.result?.list ?? []).map((r) => ({ t: num(r[0]), o: num(r[1]), h: num(r[2]), l: num(r[3]), c: num(r[4]) })).reverse();
    },
  },
  {
    name: "Binance PAXG",
    load: async (tf) => {
      const j = (await (
        await get(`https://data-api.binance.vision/api/v3/klines?symbol=PAXGUSDT&interval=${tf}&limit=300`)
      ).json()) as unknown[][];
      return j.map((r) => ({ t: num(r[0]), o: num(r[1]), h: num(r[2]), l: num(r[3]), c: num(r[4]) }));
    },
  },
];

async function loadCandles(tf: TimeframeId): Promise<{ candles: Candle[]; source: string }> {
  const span = TIMEFRAMES.find((t) => t.id === tf)?.ms ?? 60_000;
  let lastError: unknown = null;
  for (const p of providers) {
    try {
      const raw = (await p.load(tf)).filter((c) => [c.t, c.o, c.h, c.l, c.c].every(Number.isFinite));
      // These feeds trade around the clock; keep only candles from spot gold's trading hours.
      const probe = span >= 14_400_000 ? span / 2 : 0;
      const candles = raw.filter((c) => isMarketOpen(c.t + probe));
      if (candles.length >= 35) return { candles, source: p.name };
      lastError = new Error(`${p.name} returned too few candles`);
    } catch (e) {
      lastError = e;
      console.error(`${p.name} candles failed`, e);
    }
  }
  throw lastError instanceof Error ? lastError : new Error("No candle source available");
}

export async function fetchCandles(tf: TimeframeId): Promise<CandlesResult> {
  try {
    const ttl = tf === "1m" ? 4000 : 9000;
    const [{ candles, source }, q] = await Promise.all([cached(`candles:${tf}`, ttl, () => loadCandles(tf)), fetchQuote()]);
    // Shift the candle history so its latest close sits on the live spot price.
    const lastClose = candles[candles.length - 1]?.c;
    const offset = q.quote && lastClose !== undefined ? q.quote.mid - lastClose : 0;
    const r = (n: number) => Math.round((n + offset) * 100) / 100;
    return {
      tf,
      candles: candles.map((c) => ({ t: c.t, o: r(c.o), h: r(c.h), l: r(c.l), c: r(c.c) })),
      source,
      error: null,
    };
  } catch (e) {
    console.error("Gold candles failed", e);
    return { tf, candles: [], source: null, error: "The gold chart feed is not responding." };
  }
}

// ---------- News ----------

function decode(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#039;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .trim();
}

async function investingHeadlines(): Promise<Headline[]> {
  const feeds = ["https://www.investing.com/rss/news_11.rss", "https://www.investing.com/rss/news_1.rss"];
  const results = await Promise.allSettled(feeds.map(async (u) => (await get(u)).text()));
  const seen = new Set<string>();
  const out: Headline[] = [];
  for (const res of results) {
    if (res.status !== "fulfilled") continue;
    for (const item of res.value.match(/<item>[\s\S]*?<\/item>/g) ?? []) {
      const title = decode(/<title>([\s\S]*?)<\/title>/.exec(item)?.[1] ?? "");
      const link = decode(/<link>([\s\S]*?)<\/link>/.exec(item)?.[1] ?? "");
      const date = (/<pubDate>([\s\S]*?)<\/pubDate>/.exec(item)?.[1] ?? "").trim();
      const published = Date.parse(/^\d{4}-\d{2}-\d{2} /.test(date) ? `${date.replace(" ", "T")}Z` : date);
      if (!title || !link.startsWith("https://") || seen.has(link)) continue;
      seen.add(link);
      out.push({ title, link, published: Number.isFinite(published) ? published : 0, ...scoreHeadline(title) });
    }
  }
  if (!out.length) throw new Error("Investing.com sent no headlines");
  return out.sort((a, b) => b.published - a.published).slice(0, 30);
}

async function forexFactoryEvents(): Promise<CalendarEvent[]> {
  const data = (await (await get("https://nfs.faireconomy.media/ff_calendar_thisweek.json")).json()) as {
    title?: string;
    country?: string;
    date?: string;
    impact?: string;
    forecast?: string;
    previous?: string;
  }[];
  const impacts: Impact[] = ["High", "Medium", "Low", "Holiday"];
  return data
    .filter((e) => e.country === "USD")
    .map((e) => ({
      title: e.title ?? "",
      country: "USD",
      time: Date.parse(e.date ?? ""),
      impact: impacts.find((i) => i === e.impact) ?? "Low",
      forecast: e.forecast ?? "",
      previous: e.previous ?? "",
    }))
    .filter((e) => e.title && Number.isFinite(e.time))
    .sort((a, b) => a.time - b.time);
}

export async function fetchNews(): Promise<NewsResult> {
  return cached("news", 120_000, async () => {
    const [h, ev] = await Promise.allSettled([investingHeadlines(), forexFactoryEvents()]);
    const errors: string[] = [];
    if (h.status === "rejected") {
      console.error("Investing.com feed failed", h.reason);
      errors.push("Investing.com headlines are not available right now.");
    }
    if (ev.status === "rejected") {
      console.error("Forex Factory feed failed", ev.reason);
      errors.push("The Forex Factory calendar is not available right now.");
    }
    return {
      headlines: h.status === "fulfilled" ? h.value : [],
      events: ev.status === "fulfilled" ? ev.value : [],
      errors,
    };
  });
}
