export const TIMEFRAMES = [
  { id: "1m", label: "1 min", ms: 60_000 },
  { id: "5m", label: "5 min", ms: 300_000 },
  { id: "15m", label: "15 min", ms: 900_000 },
  { id: "30m", label: "30 min", ms: 1_800_000 },
  { id: "1h", label: "1 hr", ms: 3_600_000 },
  { id: "4h", label: "4 hr", ms: 14_400_000 },
  { id: "1d", label: "1 day", ms: 86_400_000 },
] as const;

export type TimeframeId = (typeof TIMEFRAMES)[number]["id"];
export const DEFAULT_TF: TimeframeId = "15m";

export function toTimeframe(value: unknown): TimeframeId {
  const found = TIMEFRAMES.find((t) => t.id === value);
  return found ? found.id : DEFAULT_TF;
}

export type Candle = { t: number; o: number; h: number; l: number; c: number };

export type Quote = { bid: number; ask: number; mid: number; ts: number; source: string };
export type QuoteResult = { quote: Quote | null; error: string | null };

export type CandlesResult = {
  tf: TimeframeId;
  candles: Candle[];
  source: string | null;
  error: string | null;
};

export type Headline = {
  title: string;
  link: string;
  published: number;
  relevant: boolean;
  score: number;
};

export type Impact = "High" | "Medium" | "Low" | "Holiday";
export type CalendarEvent = {
  title: string;
  country: string;
  time: number;
  impact: Impact;
  forecast: string;
  previous: string;
};

export type NewsResult = {
  headlines: Headline[];
  events: CalendarEvent[];
  errors: string[];
};
