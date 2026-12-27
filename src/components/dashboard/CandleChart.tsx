import { ema } from "@/lib/analysis";
import { fmtPrice } from "@/lib/format";
import type { Candle } from "@/lib/market-types";

const W = 640;
const H = 280;
const AXIS = 62;
const PAD = 14;

export function CandleChart({ candles, label }: { candles: Candle[]; label: string }) {
  const count = 60;
  const data = candles.slice(-count);
  if (data.length < 2) return null;
  const avg = ema(candles.map((c) => c.c), 20).slice(-count);
  const hi = Math.max(...data.map((c) => c.h));
  const lo = Math.min(...data.map((c) => c.l));
  const span = hi - lo || 1;
  const y = (p: number) => PAD + ((hi - p) / span) * (H - PAD * 2);
  const step = (W - AXIS) / data.length;
  const bodyW = Math.max(2, step * 0.62);
  const price = data[data.length - 1]?.c ?? lo;
  const ticks = [hi, lo + span * 0.5, lo];
  const line = avg.map((v, i) => `${i === 0 ? "M" : "L"}${(i * step + step / 2).toFixed(1)},${y(Math.min(hi, Math.max(lo, v))).toFixed(1)}`).join(" ");

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${label} gold candlestick chart, last price ${fmtPrice(price)}`} className="h-auto w-full">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={0} x2={W - AXIS} y1={y(t)} y2={y(t)} className="stroke-border" strokeDasharray="3 5" />
          <text x={W - AXIS + 6} y={y(t) + 4} className="num fill-muted-foreground text-[11px]">
            {fmtPrice(t)}
          </text>
        </g>
      ))}
      {data.map((c, i) => {
        const x = i * step + step / 2;
        const up = c.c >= c.o;
        const top = y(Math.max(c.o, c.c));
        const h = Math.max(1, Math.abs(y(c.o) - y(c.c)));
        return (
          <g key={c.t} className={up ? "fill-bull stroke-bull" : "fill-bear stroke-bear"}>
            <line x1={x} x2={x} y1={y(c.h)} y2={y(c.l)} strokeWidth={1} />
            <rect x={x - bodyW / 2} y={top} width={bodyW} height={h} rx={1} strokeWidth={0} />
          </g>
        );
      })}
      <path d={line} fill="none" className="stroke-primary" strokeWidth={1.5} opacity={0.8} />
      <line x1={0} x2={W - AXIS} y1={y(price)} y2={y(price)} className="stroke-foreground" strokeWidth={1} strokeDasharray="2 3" opacity={0.6} />
      <rect x={W - AXIS + 2} y={y(price) - 9} width={AXIS - 4} height={18} rx={4} className="fill-primary" />
      <text x={W - AXIS + 6} y={y(price) + 4} className="num fill-primary-foreground text-[11px] font-bold">
        {fmtPrice(price)}
      </text>
    </svg>
  );
}
