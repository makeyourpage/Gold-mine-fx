import type { CandlesResult, NewsResult, QuoteResult, TimeframeId } from "./market-types";

const BASE = "https://crszktydbbunptortttx.supabase.co";
const KEY = "sb_publishable_9lrpFolZ5V-IgvYDHUAn-A_F9_rAc57"; // publishable key: safe to be public

async function call<T>(params: Record<string, string>): Promise<T> {
  if (!BASE || !KEY) throw new Error("Supabase URL or key is missing from the build.");
  const res = await fetch(`${BASE.replace(/\/$/, "")}/functions/v1/market?${new URLSearchParams(params)}`, {
    headers: { apikey: KEY },
  });
  if (!res.ok) throw new Error(`Market function responded ${res.status}`);
  return (await res.json()) as T;
}

export const getQuote = () => call<QuoteResult>({ action: "quote" });
export const getCandles = (tf: TimeframeId) => call<CandlesResult>({ action: "candles", tf });
export const getNews = () => call<NewsResult>({ action: "news" });
