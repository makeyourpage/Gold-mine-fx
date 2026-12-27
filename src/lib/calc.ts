// Gold (XAU/USD): 1 standard lot = 100 oz, so a $1 move is worth $100 per lot ($1 at 0.01 lot).
export const OUNCES_PER_LOT = 100;
export const MIN_LOT = 0.01;

const r2 = (n: number) => Math.round(n * 100) / 100;
const floorLot = (n: number) => Math.floor(n * 100 + 1e-9) / 100;

export type Side = "buy" | "sell";

export type TradeCalc = {
  valuePerDollar: number;
  risk: number;
  reward: number;
  ratio: number | null;
  margin: number;
  stopDistance: number;
  targetDistance: number;
  stopValid: boolean;
  targetValid: boolean;
};

export function calcTrade(input: {
  side: Side;
  lot: number;
  entry: number;
  stop: number;
  target: number;
  leverage: number;
}): TradeCalc {
  const { side, lot, entry, stop, target, leverage } = input;
  const dir = side === "buy" ? 1 : -1;
  const stopDistance = (entry - stop) * dir;
  const targetDistance = (target - entry) * dir;
  const valuePerDollar = lot * OUNCES_PER_LOT;
  const risk = r2(Math.max(0, stopDistance) * valuePerDollar);
  const reward = r2(Math.max(0, targetDistance) * valuePerDollar);
  return {
    valuePerDollar: r2(valuePerDollar),
    risk,
    reward,
    ratio: risk > 0 && reward > 0 ? r2(reward / risk) : null,
    margin: r2((lot * OUNCES_PER_LOT * entry) / leverage),
    stopDistance: r2(stopDistance),
    targetDistance: r2(targetDistance),
    stopValid: stopDistance > 0,
    targetValid: targetDistance > 0,
  };
}

/** Largest lot (from 0.01) that keeps the loss at the stop within riskPercent of the balance. */
export function lotForRisk(balance: number, riskPercent: number, stopDistance: number): number {
  if (stopDistance <= 0 || balance <= 0) return MIN_LOT;
  const lot = floorLot((balance * riskPercent) / 100 / (stopDistance * OUNCES_PER_LOT));
  return Math.max(MIN_LOT, lot);
}

export type HedgePlan = {
  side: Side;
  lot: number;
  hedgeLot: number;
  gap: number;
  entry: number;
  target: number;
  targetProfit: number;
  hedgePrice: number;
  hedgeExit: number;
  hedgeExitProfit: number;
  maxLoss: number;
  maxLossPercent: number;
  margin: number;
  marginPercent: number;
  warnings: string[];
};

/**
 * Hedge plan: open the main trade, place an opposite order twice its size one "gap" away.
 * - Price goes our way by 2 gaps: take profit on the main trade.
 * - Hedge triggers and price runs 2 more gaps: close both for a net profit of 1 gap x lot.
 * - Hedge triggers and price returns to the entry: close both; this is the largest loss.
 * The lot is sized so that largest loss stays within riskPercent of the total amount.
 */
export function buildHedgePlan(input: {
  capital: number;
  entry: number;
  side: Side;
  atr: number;
  leverage: number;
  riskPercent?: number;
}): HedgePlan {
  const { capital, entry, side, atr, leverage } = input;
  const riskPercent = input.riskPercent ?? 2;
  const dir = side === "buy" ? 1 : -1;
  const gap = Math.max(2, r2(atr * 1.5));
  const lot = Math.max(MIN_LOT, floorLot((capital * riskPercent) / 100 / (2 * gap * OUNCES_PER_LOT)));
  const hedgeLot = r2(lot * 2);
  const per = OUNCES_PER_LOT;
  const maxLoss = r2(gap * hedgeLot * per);
  const margin = r2(((lot + hedgeLot) * per * entry) / leverage);
  const maxLossPercent = r2((maxLoss / capital) * 100);
  const marginPercent = r2((margin / capital) * 100);
  const warnings: string[] = [];
  if (maxLossPercent > 5)
    warnings.push(
      `Even at the smallest 0.01 lot, the worst case loses ${maxLossPercent}% of your amount. Add funds or skip the hedge.`,
    );
  if (marginPercent > 50)
    warnings.push(
      `Both trades together need about ${marginPercent}% of your amount as margin. Use a higher leverage or a bigger amount.`,
    );
  return {
    side,
    lot,
    hedgeLot,
    gap,
    entry: r2(entry),
    target: r2(entry + dir * 2 * gap),
    targetProfit: r2(2 * gap * lot * per),
    hedgePrice: r2(entry - dir * gap),
    hedgeExit: r2(entry - dir * 3 * gap),
    hedgeExitProfit: r2(2 * gap * hedgeLot * per - 3 * gap * lot * per),
    maxLoss,
    maxLossPercent,
    margin,
    marginPercent,
    warnings,
  };
}
