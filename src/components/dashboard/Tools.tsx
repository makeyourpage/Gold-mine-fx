import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Analysis } from "@/lib/analysis";
import { buildHedgePlan, calcTrade, lotForRisk, MIN_LOT, type Side } from "@/lib/calc";
import { fmtMoney, fmtPrice } from "@/lib/format";
import { NumberField, Section, SideToggle, Stat } from "./parts";

const LEVERAGES = ["20", "50", "100", "200", "500"];
const n = (s: string) => {
  const v = Number(s);
  return s.trim() !== "" && Number.isFinite(v) ? v : null;
};
const s2 = (v: number) => v.toFixed(2);

function LeverageSelect({ id, value, onChange }: { id: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="min-w-0 space-y-1.5">
      <Label htmlFor={id}>Leverage</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id} className="num h-11 w-full text-base">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {LEVERAGES.map((l) => (
            <SelectItem key={l} value={l}>
              1:{l}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export function Calculator({ a, price }: { a: Analysis | null; price: number | null }) {
  const planSide: Side = a?.plan.direction === "sell" ? "sell" : "buy";
  const [side, setSide] = useState<Side>(planSide);
  const [lot, setLot] = useState("0.01");
  const [entry, setEntry] = useState(a ? s2(a.plan.entry) : price ? s2(price) : "");
  const [stop, setStop] = useState(a ? s2(a.plan.stop) : "");
  const [target, setTarget] = useState(a ? s2(a.plan.tp2) : "");
  const [leverage, setLeverage] = useState("100");
  const [balance, setBalance] = useState("1000");
  const [riskPct, setRiskPct] = useState("1");

  const fill = () => {
    if (!a) return;
    setSide(planSide);
    setEntry(s2(a.plan.entry));
    setStop(s2(a.plan.stop));
    setTarget(s2(a.plan.tp2));
  };

  const L = n(lot);
  const E = n(entry);
  const S = n(stop);
  const T = n(target);
  const lotOk = L !== null && L >= MIN_LOT;
  const r = lotOk && E !== null && S !== null && T !== null ? calcTrade({ side, lot: L, entry: E, stop: S, target: T, leverage: Number(leverage) }) : null;
  const B = n(balance);
  const R = n(riskPct);
  const suggested = r && r.stopValid && B !== null && R !== null && B > 0 && R > 0 ? lotForRisk(B, R, r.stopDistance) : null;

  return (
    <Section
      id="calculator"
      title="Trading calculator"
      hint="Lot size starts at 0.01. Results update as you type."
      action={
        a ? (
          <Button type="button" variant="secondary" size="sm" onClick={fill}>
            Fill from signal
          </Button>
        ) : null
      }
    >
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-4">
          <SideToggle side={side} onChange={setSide} />
          <div className="grid grid-cols-2 gap-3">
            <NumberField id="calc-lot" label="Lot size" value={lot} onChange={setLot} min="0.01" />
            <LeverageSelect id="calc-lev" value={leverage} onChange={setLeverage} />
            <NumberField id="calc-entry" label="Entry price" value={entry} onChange={setEntry} />
            <NumberField id="calc-stop" label="Stop loss" value={stop} onChange={setStop} />
            <NumberField id="calc-target" label="Take profit" value={target} onChange={setTarget} />
            <div className="flex items-end">
              <Button type="button" variant="outline" className="h-11 w-full" disabled={!price} onClick={() => price && setEntry(s2(price))}>
                Use live price
              </Button>
            </div>
          </div>
          {!lotOk ? <p className="text-sm text-bear">The smallest lot size is 0.01.</p> : null}
          {r && !r.stopValid ? <p className="text-sm text-bear">For a {side}, the stop loss must be {side === "buy" ? "below" : "above"} the entry price.</p> : null}
          {r && !r.targetValid ? <p className="text-sm text-bear">For a {side}, the take profit must be {side === "buy" ? "above" : "below"} the entry price.</p> : null}
        </div>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <Stat label="Loss at stop" value={r ? fmtMoney(-r.risk) : "—"} tone="sell" sub={r ? `$${fmtPrice(Math.abs(r.stopDistance))} move` : undefined} />
            <Stat label="Profit at target" value={r ? fmtMoney(r.reward) : "—"} tone="buy" sub={r ? `$${fmtPrice(Math.abs(r.targetDistance))} move` : undefined} />
            <Stat label="Risk : reward" value={r?.ratio ? `1 : ${r.ratio}` : "—"} />
            <Stat label="Margin needed" value={r ? fmtMoney(r.margin) : "—"} />
            <Stat label="Value of a $1 move" value={r ? fmtMoney(r.valuePerDollar) : "—"} />
            <Stat label="Suggested lot" value={suggested !== null ? suggested.toFixed(2) : "—"} sub="For the risk below" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <NumberField id="calc-balance" label="Account balance" value={balance} onChange={setBalance} prefix="$" step="1" />
            <NumberField id="calc-risk" label="Risk per trade (%)" value={riskPct} onChange={setRiskPct} step="0.5" />
          </div>
          {suggested !== null ? (
            <Button type="button" variant="secondary" className="w-full" onClick={() => setLot(suggested.toFixed(2))}>
              Use suggested lot {suggested.toFixed(2)}
            </Button>
          ) : null}
        </div>
      </div>
    </Section>
  );
}

export function Hedge({ a, price, tfLabel }: { a: Analysis | null; price: number | null; tfLabel: string }) {
  const [capital, setCapital] = useState("");
  const [entry, setEntry] = useState("");
  const [leverage, setLeverage] = useState("100");

  const C = n(capital);
  const E = n(entry);
  const side: Side = !a ? "buy" : a.plan.direction !== "wait" ? a.plan.direction : a.techScore >= 0 ? "buy" : "sell";
  const opp = side === "buy" ? "SELL" : "BUY";
  const plan = a && C !== null && C > 0 && E !== null && E > 0 ? buildHedgePlan({ capital: C, entry: E, side, atr: a.atr, leverage: Number(leverage) }) : null;
  const away = plan && price ? Math.abs(price - plan.entry) : 0;

  return (
    <Section id="hedging" title="Hedging strategy" hint="Enter your total amount and first entry price. The plan is worked out from the current market.">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <NumberField id="hedge-capital" label="Total amount" value={capital} onChange={setCapital} prefix="$" step="1" placeholder="1000" />
        <NumberField id="hedge-entry" label="Initial entry price" value={entry} onChange={setEntry} placeholder={price ? s2(price) : "0.00"} />
        <LeverageSelect id="hedge-lev" value={leverage} onChange={setLeverage} />
        <div className="flex items-end">
          <Button type="button" variant="outline" className="h-11 w-full" disabled={!price} onClick={() => price && setEntry(s2(price))}>
            Use live price
          </Button>
        </div>
      </div>

      {!a ? (
        <p className="mt-4 text-sm text-muted-foreground">The plan needs live chart data, which is not available right now.</p>
      ) : !plan ? (
        <p className="mt-4 text-sm text-muted-foreground">Enter both values to see your plan.</p>
      ) : (
        <div className="mt-5 space-y-4" data-testid="hedge-plan">
          <p className="text-sm">
            The {tfLabel} market leans <span className={side === "buy" ? "font-semibold text-bull" : "font-semibold text-bear"}>{side === "buy" ? "up" : "down"}</span> ({a.signal}), so the plan starts with a{" "}
            <span className="font-semibold uppercase">{side}</span> and protects it with a {opp.toLowerCase()} order ${fmtPrice(plan.gap)} away.
          </p>
          {plan.warnings.map((w) => (
            <div key={w} className="flex items-start gap-3 rounded-xl border border-bear/40 bg-bear/10 p-3 text-sm">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-bear" aria-hidden />
              <span>{w}</span>
            </div>
          ))}
          {price && away > plan.gap ? (
            <p className="rounded-xl bg-muted p-3 text-sm text-muted-foreground">
              Your entry price is ${fmtPrice(away)} from the live price ({fmtPrice(price)}). The levels below are measured from your entry.
            </p>
          ) : null}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat label="Main lot" value={plan.lot.toFixed(2)} />
            <Stat label="Hedge lot" value={plan.hedgeLot.toFixed(2)} />
            <Stat label="Worst-case loss" value={fmtMoney(-plan.maxLoss)} tone="sell" sub={`${plan.maxLossPercent}% of amount`} />
            <Stat label="Margin for both" value={fmtMoney(plan.margin)} sub={`${plan.marginPercent}% of amount`} />
          </div>
          <ol className="space-y-2 text-sm">
            {[
              <>
                <span className="font-semibold uppercase">{side}</span> <span className="num">{plan.lot.toFixed(2)}</span> lot at <span className="num font-semibold">{fmtPrice(plan.entry)}</span>.
              </>,
              <>
                Set take profit at <span className="num font-semibold">{fmtPrice(plan.target)}</span> for about <span className="num font-semibold text-bull">{fmtMoney(plan.targetProfit)}</span>. If it is hit, cancel the hedge order.
              </>,
              <>
                Place a pending <span className="font-semibold">{opp}</span> order of <span className="num">{plan.hedgeLot.toFixed(2)}</span> lot at <span className="num font-semibold">{fmtPrice(plan.hedgePrice)}</span>. This is your hedge instead of a stop loss.
              </>,
              <>
                If the hedge opens and price reaches <span className="num font-semibold">{fmtPrice(plan.hedgeExit)}</span>, close both trades for about <span className="num font-semibold text-bull">{fmtMoney(plan.hedgeExitProfit)}</span> net.
              </>,
              <>
                If the hedge opens and price comes back to <span className="num font-semibold">{fmtPrice(plan.entry)}</span>, close both trades. This is the worst case: about <span className="num font-semibold text-bear">{fmtMoney(-plan.maxLoss)}</span>. Do not add more trades.
              </>,
            ].map((step, i) => (
              <li key={i} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-xl bg-muted/60 p-3">
                <span className="num flex size-6 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">{i + 1}</span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
          <p className="text-xs text-muted-foreground">Spreads, swaps and commissions are not included. Some brokers do not allow opposite trades on the same account.</p>
        </div>
      )}
    </Section>
  );
}
