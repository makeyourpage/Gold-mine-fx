// Keyword-based reading of headlines: what each one usually means for the gold price.
const RELEVANT =
  /\b(gold|bullion|xau|precious metals?|fed|federal reserve|powell|fomc|dollar|inflation|cpi|pce|rate cuts?|rate hikes?|interest rates?|treasur(y|ies)|yields?|safe[- ]haven|payrolls?|jobs report|tariffs?|geopolit\w*|recession|war|attacks?|conflict|ceasefire)\b/i;

const GOLD = /\b(gold|bullion|xau)\b/i;
const GOLD_UP =
  /\b(rises?|rose|gains?|climbs?|jumps?|rall(y|ies)|surges?|soars?|advances?|record|higher|rebounds?|firms?|up)\b/i;
const GOLD_DOWN =
  /\b(dips?|falls?|fell|slips?|drops?|retreats?|eases?|slides?|tumbles?|lower|sinks?|declines?|down|loses?|pressured?)\b/i;

const BULLISH =
  /\b(rate cuts?|dovish|easing|weak(er|ens)? dollar|dollar (falls|slips|drops|weakens|retreats|eases|dips|slides)|safe[- ]haven|tensions?|war|attacks?|conflict|uncertaint\w*|recession|yields (fall|drop|slip|ease|decline)|central bank buying)\b/i;
const BEARISH =
  /\b(hawkish|rate hikes?|strong(er)? dollar|dollar (rises|gains|climbs|jumps|rallies|strengthens|firms|advances)|yields (rise|jump|climb|surge|advance)|ceasefire|peace (deal|talks)|truce|profit[- ]taking|risk[- ]on)\b/i;

export function scoreHeadline(title: string): { relevant: boolean; score: number } {
  if (!RELEVANT.test(title)) return { relevant: false, score: 0 };
  let raw = 0;
  if (GOLD.test(title)) {
    if (GOLD_UP.test(title)) raw += 2;
    if (GOLD_DOWN.test(title)) raw -= 2;
  }
  if (BULLISH.test(title)) raw += 1;
  if (BEARISH.test(title)) raw -= 1;
  return { relevant: true, score: Math.max(-1, Math.min(1, raw / 2)) };
}

export type NewsBias = {
  score: number;
  label: "Bullish" | "Bearish" | "Neutral";
  bullish: number;
  bearish: number;
  counted: number;
};

export function summarizeNews(headlines: { relevant: boolean; score: number }[]): NewsBias {
  const rel = headlines.filter((h) => h.relevant);
  const bullish = rel.filter((h) => h.score > 0).length;
  const bearish = rel.filter((h) => h.score < 0).length;
  const score = rel.length ? rel.reduce((s, h) => s + h.score, 0) / rel.length : 0;
  const label = score > 0.15 ? "Bullish" : score < -0.15 ? "Bearish" : "Neutral";
  return { score, label, bullish, bearish, counted: rel.length };
}
