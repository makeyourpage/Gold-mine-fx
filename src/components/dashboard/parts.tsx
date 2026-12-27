import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Verdict } from "@/lib/analysis";

export function Section({
  id,
  title,
  hint,
  action,
  children,
}: {
  id: string;
  title: string;
  hint?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="rounded-2xl border bg-card p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div className="min-w-0">
          <h2 id={`${id}-title`} className="text-lg font-semibold tracking-tight">
            {title}
          </h2>
          {hint ? <p className="mt-0.5 text-sm text-muted-foreground">{hint}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Stat({ label, value, tone, sub }: { label: string; value: ReactNode; tone?: Verdict; sub?: ReactNode }) {
  return (
    <div className="rounded-xl bg-muted/60 p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={cn("num mt-1 text-lg font-semibold", toneText(tone))}>{value}</div>
      {sub ? <div className="mt-0.5 text-xs text-muted-foreground">{sub}</div> : null}
    </div>
  );
}

export function toneText(tone?: Verdict): string {
  return tone === "buy" ? "text-bull" : tone === "sell" ? "text-bear" : "";
}

export function ToneBadge({ tone, children }: { tone: Verdict; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-semibold",
        tone === "buy" && "bg-bull/15 text-bull",
        tone === "sell" && "bg-bear/15 text-bear",
        tone === "neutral" && "bg-muted text-muted-foreground",
      )}
    >
      {children}
    </span>
  );
}

export function NumberField({
  id,
  label,
  value,
  onChange,
  step = "0.01",
  min,
  placeholder,
  prefix,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  step?: string;
  min?: string;
  placeholder?: string;
  prefix?: string;
}) {
  return (
    <div className="min-w-0 space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        {prefix ? (
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
            {prefix}
          </span>
        ) : null}
        <Input
          id={id}
          type="number"
          inputMode="decimal"
          step={step}
          {...(min ? { min } : {})}
          {...(placeholder ? { placeholder } : {})}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={cn("num h-11 text-base", prefix && "pl-7")}
        />
      </div>
    </div>
  );
}

export function SideToggle({ side, onChange }: { side: "buy" | "sell"; onChange: (s: "buy" | "sell") => void }) {
  return (
    <div role="group" aria-label="Trade direction" className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
      {(["buy", "sell"] as const).map((s) => (
        <button
          key={s}
          type="button"
          aria-pressed={side === s}
          onClick={() => onChange(s)}
          className={cn(
            "h-10 cursor-pointer rounded-lg text-sm font-semibold uppercase tracking-wide transition-colors",
            side === s
              ? s === "buy"
                ? "bg-bull text-background"
                : "bg-bear text-background"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {s}
        </button>
      ))}
    </div>
  );
}
