import { AlertTriangle, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";
import { fmtTime } from "@/lib/format";
import { formatCountdown } from "@/lib/market-hours";
import type { NewsResult } from "@/lib/market-types";
import type { NewsBias } from "@/lib/news-sentiment";
import { Section, Stat, ToneBadge } from "./parts";

export function NewsPanel({ news, bias, now }: { news: NewsResult; bias: NewsBias; now: number | null }) {
  const tone = bias.label === "Bullish" ? "buy" : bias.label === "Bearish" ? "sell" : "neutral";
  const relevant = news.headlines.filter((h) => h.relevant).slice(0, 8);
  const events = (now === null ? news.events : news.events.filter((e) => e.time > now - 3 * 3_600_000)).filter((e) => e.impact !== "Low").slice(0, 10);
  const next = now === null ? undefined : news.events.find((e) => e.impact === "High" && e.time > now && e.time - now < 3_600_000);
  const local = now !== null;

  return (
    <Section id="news" title="News outlook" hint="Headlines from Investing.com and the Forex Factory calendar." action={<ToneBadge tone={tone}>{bias.label} for gold</ToneBadge>}>
      {news.errors.map((e) => (
        <p key={e} role="status" className="mb-3 rounded-lg bg-muted p-3 text-sm text-muted-foreground">
          {e}
        </p>
      ))}
      {next && now !== null ? (
        <div className="mb-4 flex items-start gap-3 rounded-xl border border-primary/50 bg-primary/10 p-3 text-sm">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          <span>
            High-impact news in <span className="num font-semibold">{formatCountdown(next.time - now)}</span>: {next.title}. Expect sharp moves; avoid new trades until it passes.
          </span>
        </div>
      ) : null}
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Bullish" value={bias.bullish} tone="buy" />
        <Stat label="Bearish" value={bias.bearish} tone="sell" />
        <Stat label="Headlines read" value={bias.counted} />
      </div>

      <div className="mt-5 grid gap-6 lg:grid-cols-2">
        <div className="min-w-0">
          <h3 className="mb-2 text-sm font-semibold text-muted-foreground">Investing.com headlines</h3>
          {relevant.length ? (
            <ul className="divide-y">
              {relevant.map((h) => (
                <li key={h.link} className="py-2.5">
                  <a href={h.link} target="_blank" rel="noreferrer noopener" className="group flex items-start gap-2 text-sm hover:text-primary">
                    <span className="min-w-0 flex-1">{h.title}</span>
                    <ExternalLink className="mt-0.5 size-3.5 shrink-0 text-muted-foreground group-hover:text-primary" aria-hidden />
                  </a>
                  <div className="mt-1 flex items-center gap-2">
                    <ToneBadge tone={h.score > 0 ? "buy" : h.score < 0 ? "sell" : "neutral"}>{h.score > 0 ? "Bullish" : h.score < 0 ? "Bearish" : "Neutral"}</ToneBadge>
                    {h.published ? <span className="num text-xs text-muted-foreground">{fmtTime(h.published, local, true)}</span> : null}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No gold-related headlines right now.</p>
          )}
        </div>
        <div className="min-w-0">
          <h3 className="mb-2 text-sm font-semibold text-muted-foreground">Forex Factory calendar (US dollar)</h3>
          {events.length ? (
            <ul className="divide-y">
              {events.map((e) => {
                const past = now !== null && e.time < now;
                return (
                  <li key={`${e.time}-${e.title}`} className={cn("grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2.5", past && "opacity-55")}>
                    <div className="min-w-0">
                      <div className="text-sm">{e.title}</div>
                      <div className="num text-xs text-muted-foreground">
                        {fmtTime(e.time, local, true)}
                        {e.forecast ? ` · Forecast ${e.forecast}` : ""}
                        {e.previous ? ` · Previous ${e.previous}` : ""}
                      </div>
                    </div>
                    <span
                      className={cn(
                        "shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold",
                        e.impact === "High" ? "bg-bear/15 text-bear" : e.impact === "Medium" ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground",
                      )}
                    >
                      {e.impact}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No medium or high impact US events left this week.</p>
          )}
        </div>
      </div>
    </Section>
  );
}
