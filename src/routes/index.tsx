import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { z } from "zod";
import { CandleChart } from "@/components/dashboard/CandleChart";
import { NewsPanel } from "@/components/dashboard/NewsPanel";
import { Section } from "@/components/dashboard/parts";
import { CandlePanel, Commentary, IndicatorList, SignalCard, TradePlanCard } from "@/components/dashboard/SignalPanels";
import { Calculator, Hedge } from "@/components/dashboard/Tools";
import { useNow } from "@/hooks/use-now";
import { analyze, buildCommentary, summarizeMinutes } from "@/lib/analysis";
import { fmtPrice, fmtSigned } from "@/lib/format";
import { formatCountdown, getMarketStatus } from "@/lib/market-hours";
import { TIMEFRAMES, toTimeframe, type Candle } from "@/lib/market-types";
import { summarizeNews } from "@/lib/news-sentiment";
import { candlesOptions, newsOptions, quoteOptions } from "@/lib/queries";
import { cn } from "@/lib/utils";

const TITLE = "Gold Signal Live — XAU/USD buy and sell signals";
const DESCRIPTION =
  "Live gold price with buy and sell signals from technical, candle and news analysis, minute-by-minute commentary, a trading calculator and a hedging planner.";

export const Route = createFileRoute("/")({
  validateSearch: z.object({ tf: z.string().optional() }),
  loaderDeps: ({ search }) => ({ tf: toTimeframe(search.tf) }),
  loader: async ({ context, deps }) => {
    const qc = context.queryClient;
    const [quote, candles, minute, news] = await Promise.all([
      qc.ensureQueryData(quoteOptions),
      qc.ensureQueryData(candlesOptions(deps.tf)),
      qc.ensureQueryData(candlesOptions("1m")),
      qc.ensureQueryData(newsOptions),
    ]);
    return { quote, candles, minute, news };
  },
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
  errorComponent: LoadError,
  notFoundComponent: () => <p className="p-8 text-center text-muted-foreground">Page not found.</p>,
});

function LoadError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  console.error(error);
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-xl font-semibold">Gold Signal Live could not load</h1>
      <p className="text-sm text-muted-foreground">The market data did not arrive. Please try again.</p>
      <button
        type="button"
        className="cursor-pointer rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
        onClick={() => {
          void router.invalidate();
          reset();
        }}
      >
        Try again
      </button>
    </div>
  );
}

function withLive(candles: Candle[], mid: number | null): Candle[] {
  const end = candles[candles.length - 1];
  if (!end || mid === null) return candles;
  return [...candles.slice(0, -1), { ...end, c: mid, h: Math.max(end.h, mid), l: Math.min(end.l, mid) }];
}

const NAV = [
  ["signal", "Signal"],
  ["plan", "Trade plan"],
  ["commentary", "Commentary"],
  ["technical", "Technical"],
  ["candles", "Candles"],
  ["news", "News"],
  ["calculator", "Calculator"],
  ["hedging", "Hedging"],
] as const;

function Dashboard() {
  const initial = Route.useLoaderData();
  const tf = toTimeframe(Route.useSearch().tf);
  const tfLabel = TIMEFRAMES.find((t) => t.id === tf)?.label ?? tf;
  const now = useNow();

  const { data: quoteRes } = useQuery({ ...quoteOptions, initialData: initial.quote });
  const { data: candlesRes } = useQuery({ ...candlesOptions(tf), ...(initial.candles.tf === tf ? { initialData: initial.candles } : {}) });
  const { data: minuteRes } = useQuery({ ...candlesOptions("1m"), initialData: initial.minute });
  const { data: news } = useQuery({ ...newsOptions, initialData: initial.news });

  const quote = quoteRes.quote;
  const mid = quote?.mid ?? null;
  const status = now === null ? null : getMarketStatus(now);

  const candles = useMemo(() => withLive(candlesRes?.candles ?? [], mid), [candlesRes, mid]);
  const minute = useMemo(() => withLive(minuteRes.candles, mid), [minuteRes, mid]);
  const bias = useMemo(() => summarizeNews(news.headlines), [news]);
  const analysis = useMemo(() => analyze(candles, bias.score), [candles, bias.score]);
  const lines = useMemo(() => buildCommentary(minute), [minute]);
  const summary = useMemo(() => summarizeMinutes(minute), [minute]);

  const price = mid ?? candles[candles.length - 1]?.c ?? null;
  const hourAgo = minute[minute.length - 61]?.c;
  const hourChange = price !== null && hourAgo !== undefined ? price - hourAgo : null;
  const forming = minute[minute.length - 1];
  const live = status?.open && forming && price !== null ? { price, change: price - forming.o } : null;

  const prev = useRef(price);
  const [tick, setTick] = useState<"up" | "down" | null>(null);
  useEffect(() => {
    if (price === null || prev.current === null || price === prev.current) {
      prev.current = price;
      return;
    }
    setTick(price > prev.current ? "up" : "down");
    prev.current = price;
  }, [price]);

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-20 border-b bg-background/90 backdrop-blur-md">
        <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3">
          <div className="min-w-0">
            <div className="truncate text-sm font-bold tracking-tight text-gold-gradient">Gold Signal Live</div>
            <div className="truncate text-xs text-muted-foreground">XAU/USD · {quote ? quote.source : "price feed offline"}</div>
          </div>
          <div className="text-right">
            <div data-testid="live-price" className={cn("num text-2xl font-bold transition-colors", tick === "up" && "text-bull", tick === "down" && "text-bear")}>
              {price !== null ? fmtPrice(price) : "—"}
            </div>
            <div className={cn("num text-xs", hourChange !== null && hourChange > 0 ? "text-bull" : hourChange !== null && hourChange < 0 ? "text-bear" : "text-muted-foreground")}>
              {hourChange !== null ? `${fmtSigned(hourChange)} in 1 hr` : " "}
            </div>
          </div>
        </div>
        <nav aria-label="Sections" className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-3 pb-2">
          {NAV.map(([id, label]) => (
            <a key={id} href={`#${id}`} className="shrink-0 rounded-full px-3 py-1.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground">
              {label}
            </a>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl space-y-4 px-4 py-4 sm:space-y-6 sm:py-6">
        <h1 className="sr-only">Gold Signal Live: gold buy and sell signals</h1>

        <div
          data-testid="market-status"
          className={cn(
            "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border p-4",
            status?.open === false ? "border-bear/40 bg-bear/10" : "bg-card",
          )}
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2 font-semibold">
              <span className={cn("size-2.5 shrink-0 rounded-full", status === null ? "bg-muted-foreground" : status.open ? "bg-bull" : "bg-bear")} />
              {status === null ? "Checking market hours…" : status.open ? "Market open" : "Market closed"}
            </div>
            <div className="mt-0.5 text-sm text-muted-foreground">
              {status === null
                ? " "
                : status.open
                  ? "Gold trades Sunday evening to Friday evening, New York time."
                  : status.reason === "weekend"
                    ? "Closed for the weekend. Prices shown are from the last session."
                    : "Daily one-hour break. Prices shown are from the last session."}
            </div>
          </div>
          {status ? (
            <div className="text-right">
              <div className="text-xs text-muted-foreground">{status.open ? "Closes in" : "Opens in"}</div>
              <div data-testid="countdown" className="num text-xl font-bold">
                {formatCountdown(status.nextChange - (now ?? status.nextChange))}
              </div>
            </div>
          ) : null}
        </div>

        {quoteRes.error ? <p role="alert" className="rounded-xl border border-bear/40 bg-bear/10 p-3 text-sm">{quoteRes.error} Showing the latest chart price instead.</p> : null}
        {candlesRes?.error ? <p role="alert" className="rounded-xl border border-bear/40 bg-bear/10 p-3 text-sm">{candlesRes.error} Signals will return when it does.</p> : null}

        <div id="signal" className="grid gap-4 sm:gap-6 lg:grid-cols-[22rem_minmax(0,1fr)]">
          {analysis ? (
            <SignalCard a={analysis} tfLabel={tfLabel} marketOpen={status ? status.open : null} />
          ) : (
            <div className="rounded-2xl border bg-card p-6 text-sm text-muted-foreground">{candlesRes ? "No signal yet: waiting for chart data." : "Loading the chart…"}</div>
          )}
          <div className="min-w-0 rounded-2xl border bg-card p-3 sm:p-4">
            {candles.length ? <CandleChart candles={candles} label={tfLabel} /> : <div className="p-6 text-sm text-muted-foreground">Chart not available.</div>}
          </div>
        </div>

        <Section
          id="plan"
          title="Trade plan"
          hint="Pick a timeframe. The signal, chart and plan all follow it."
          action={
            <div role="group" aria-label="Timeframe" className="flex max-w-full gap-1 overflow-x-auto rounded-xl bg-muted p-1">
              {TIMEFRAMES.map((t) => (
                <Link
                  key={t.id}
                  to="/"
                  search={{ tf: t.id }}
                  replace
                  resetScroll={false}
                  aria-current={t.id === tf ? "true" : undefined}
                  className={cn(
                    "shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                    t.id === tf ? "bg-primary text-primary-foreground shadow-gold" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {t.label}
                </Link>
              ))}
            </div>
          }
        >
          {analysis ? <TradePlanCard a={analysis} tfLabel={tfLabel} /> : <p className="text-sm text-muted-foreground">The plan appears once chart data loads.</p>}
        </Section>

        <Commentary lines={lines} summary={summary} live={live} local={now !== null} />

        {analysis ? (
          <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
            <IndicatorList a={analysis} />
            <CandlePanel a={analysis} local={now !== null} />
          </div>
        ) : null}

        <NewsPanel news={news} bias={bias} now={now} />
        <Calculator a={analysis} price={price} />
        <Hedge a={analysis} price={price} tfLabel={tfLabel} />

        <footer className="pb-8 pt-2 text-center text-xs text-muted-foreground">
          Signals are calculated automatically from price and news data and can be wrong. This is not financial advice; trade at your own risk. Prices may differ slightly from your broker.
        </footer>
      </main>
    </div>
  );
}
