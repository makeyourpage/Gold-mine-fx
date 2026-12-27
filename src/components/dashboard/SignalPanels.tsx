import { cn } from "@/lib/utils";
import type { Analysis, CommentaryLine, Verdict } from "@/lib/analysis";
import { fmtPrice, fmtSigned, fmtTime } from "@/lib/format";
import { Section, Stat, ToneBadge, toneText } from "./parts";

const verdictOf = (n: number): Verdict => (n >= 0.2 ? "buy" : n <= -0.2 ? "sell" : "neutral");
const word = (v: Verdict) => (v === "buy" ? "Bullish" : v === "sell" ? "Bearish" : "Neutral");

function ScoreBar({ label, score }: { label: string; score: number }) {
  const v = verdictOf(score);
  return (
    <div>
      <div className="flex items-center justify-between text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span className={cn("font-semibold", toneText(v))}>{word(v)}</span>
      </div>
      <div className="relative mt-1.5 h-2 rounded-full bg-muted">
        <div className="absolute left-1/2 top-0 h-2 w-px bg-border" />
        <div
          className={cn("absolute top-0 h-2 rounded-full", score >= 0 ? "bg-bull" : "bg-bear")}
          style={{ left: score >= 0 ? "50%" : `${50 + score * 50}%`, width: `${Math.abs(score) * 50}%` }}
        />
      </div>
    </div>
  );
}

export function SignalCard({ a, tfLabel, marketOpen }: { a: Analysis; tfLabel: string; marketOpen: boolean | null }) {
  const tone: Verdict = a.plan.direction === "wait" ? "neutral" : a.plan.direction;
  return (
    <div
      className={cn(
        "rounded-2xl border p-5 sm:p-6",
        tone === "buy" && "border-bull/40 bg-bull/10",
        tone === "sell" && "border-bear/40 bg-bear/10",
        tone === "neutral" && "bg-card",
      )}
    >
      <div className="text-sm text-muted-foreground">Signal on {tfLabel}</div>
      <div data-testid="signal" className={cn("mt-1 text-4xl font-bold tracking-tight sm:text-5xl", toneText(tone))}>
        {a.signal}
      </div>
      <div className="mt-2 text-sm text-muted-foreground">
        Confidence <span className="num font-semibold text-foreground">{a.confidence}%</span> · {a.trend}
      </div>
      {marketOpen === false ? (
        <p className="mt-2 text-sm text-muted-foreground">Market is closed. This is based on the last traded prices.</p>
      ) : null}
      <div className="relative mt-5 h-2.5 rounded-full bg-linear-to-r from-bear via-muted to-bull">
        <div
          className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background bg-foreground"
          style={{ left: `${50 + a.score * 50}%` }}
        />
      </div>
      <div className="mt-1.5 flex justify-between text-xs text-muted-foreground">
        <span>Strong sell</span>
        <span>Wait</span>
        <span>Strong buy</span>
      </div>
      <div className="mt-5 space-y-3">
        <ScoreBar label="Technical indicators" score={a.techScore} />
        <ScoreBar label="Candle analysis" score={a.candleScore} />
        <ScoreBar label="News" score={a.newsScore} />
      </div>
    </div>
  );
}

export function IndicatorList({ a }: { a: Analysis }) {
  const buys = a.indicators.filter((i) => i.verdict === "buy").length;
  const sells = a.indicators.filter((i) => i.verdict === "sell").length;
  return (
    <Section id="technical" title="Technical analysis" hint={`${buys} buy · ${sells} sell · ${a.indicators.length - buys - sells} neutral`}>
      <ul className="divide-y">
        {a.indicators.map((i) => (
          <li key={i.name} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2.5">
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-medium">{i.name}</span>
                <span className="num text-sm text-muted-foreground">{i.value}</span>
              </div>
              <div className="text-sm text-muted-foreground">{i.note}</div>
            </div>
            <ToneBadge tone={i.verdict}>{i.verdict === "neutral" ? "Neutral" : i.verdict === "buy" ? "Buy" : "Sell"}</ToneBadge>
          </li>
        ))}
      </ul>
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
        <Stat label="Support 2" value={fmtPrice(a.levels.s2)} />
        <Stat label="Support 1" value={fmtPrice(a.levels.s1)} />
        <Stat label="Pivot" value={fmtPrice(a.levels.pivot)} />
        <Stat label="Resistance 1" value={fmtPrice(a.levels.r1)} />
        <Stat label="Resistance 2" value={fmtPrice(a.levels.r2)} />
      </div>
    </Section>
  );
}

export function TradePlanCard({ a, tfLabel }: { a: Analysis; tfLabel: string }) {
  const p = a.plan;
  const dist = (n: number) => `$${fmtPrice(Math.abs(n - p.entry))} away`;
  return (
    <div>
      {p.direction === "wait" ? (
        <div className="grid grid-cols-2 gap-2">
          <Stat label="Buy if price breaks above" value={fmtPrice(p.buyAbove)} tone="buy" />
          <Stat label="Sell if price breaks below" value={fmtPrice(p.sellBelow)} tone="sell" />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          <Stat label={`${p.direction === "buy" ? "Buy" : "Sell"} entry`} value={fmtPrice(p.entry)} tone={p.direction} sub="Live price" />
          <Stat label="Stop loss" value={fmtPrice(p.stop)} tone="sell" sub={dist(p.stop)} />
          <Stat label="Target 1" value={fmtPrice(p.tp1)} tone="buy" sub="1 : 1" />
          <Stat label="Target 2" value={fmtPrice(p.tp2)} tone="buy" sub="1 : 2" />
          <Stat label="Target 3" value={fmtPrice(p.tp3)} tone="buy" sub="1 : 3" />
        </div>
      )}
      <p className="mt-3 text-sm text-muted-foreground">
        {p.note} Stop and targets use the average {tfLabel} candle range (${fmtPrice(a.atr)}).
      </p>
    </div>
  );
}

export function CandlePanel({ a, local }: { a: Analysis; local: boolean }) {
  const v = verdictOf(a.candleScore);
  return (
    <Section id="candles" title="Candle analysis" action={<ToneBadge tone={v}>{word(v)}</ToneBadge>}>
      <p className="text-sm">{a.candleRead}</p>
      {a.patterns.length ? (
        <ul className="mt-3 space-y-2">
          {a.patterns.map((p) => (
            <li key={`${p.t}-${p.name}`} className="rounded-xl bg-muted/60 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className={cn("font-semibold", toneText(p.bias > 0 ? "buy" : p.bias < 0 ? "sell" : "neutral"))}>{p.name}</span>
                <span className="num text-xs text-muted-foreground">{fmtTime(p.t, local, true)}</span>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">{p.note}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">No clear pattern in the last five candles.</p>
      )}
    </Section>
  );
}

const DOT: Record<CommentaryLine["kind"], string> = {
  "big-bull": "bg-bull ring-4 ring-bull/25",
  bull: "bg-bull",
  flat: "bg-muted-foreground",
  bear: "bg-bear",
  "big-bear": "bg-bear ring-4 ring-bear/25",
};

export function Commentary({
  lines,
  summary,
  live,
  local,
}: {
  lines: CommentaryLine[];
  summary: { change: number; green: number; red: number; verdict: string; span: number } | null;
  live: { price: number; change: number } | null;
  local: boolean;
}) {
  return (
    <Section id="commentary" title="Live commentary" hint="A new line every minute, like a score update.">
      {summary ? (
        <div className="mb-4 grid grid-cols-3 gap-2">
          <Stat label={`Last ${summary.span} min`} value={fmtSigned(summary.change)} tone={summary.change > 0 ? "buy" : summary.change < 0 ? "sell" : "neutral"} />
          <Stat label="Green / red" value={`${summary.green} / ${summary.red}`} />
          <Stat label="Scoreboard" value={<span className="font-sans text-base">{summary.verdict}</span>} />
        </div>
      ) : null}
      {live ? (
        <div className="mb-3 flex items-center gap-3 rounded-xl border border-primary/40 bg-primary/10 p-3 text-sm">
          <span className="relative flex size-2.5 shrink-0">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60 motion-reduce:hidden" />
            <span className="relative inline-flex size-2.5 rounded-full bg-primary" />
          </span>
          <span className="min-w-0">
            In play: gold at <span className="num font-semibold">{fmtPrice(live.price)}</span>,{" "}
            <span className={cn("num font-semibold", live.change > 0 ? "text-bull" : live.change < 0 ? "text-bear" : "")}>{fmtSigned(live.change)}</span> this minute.
          </span>
        </div>
      ) : null}
      {lines.length ? (
        <ol className="max-h-[28rem] space-y-1 overflow-y-auto pr-1">
          {lines.map((l) => (
            <li key={l.t} className="grid grid-cols-[3rem_auto_minmax(0,1fr)] items-start gap-3 rounded-lg px-1 py-2">
              <span className="num pt-0.5 text-xs text-muted-foreground">{fmtTime(l.t + 60_000, local)}</span>
              <span className={cn("mt-1.5 size-2.5 rounded-full", DOT[l.kind])} />
              <div className="min-w-0">
                <p className={cn("text-sm", (l.kind === "big-bull" || l.kind === "big-bear") && "font-semibold")}>{l.text}</p>
                {l.tags.length ? (
                  <div className="mt-1 flex flex-wrap gap-1">
                    {l.tags.map((t) => (
                      <span key={t} className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                        {t}
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-sm text-muted-foreground">Minute-by-minute prices are not available right now.</p>
      )}
    </Section>
  );
}
