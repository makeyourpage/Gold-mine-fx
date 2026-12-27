import { describe, expect, it } from "vitest";
import { buildHedgePlan, calcTrade, lotForRisk } from "@/lib/calc";
import { getMarketStatus, isMarketOpen } from "@/lib/market-hours";
import { scoreHeadline } from "@/lib/news-sentiment";
import { analyze } from "@/lib/analysis";
import type { Candle } from "@/lib/market-types";

describe("trading calculator", () => {
  it("values a $1 move at $1 for the smallest 0.01 lot", () => {
    const r = calcTrade({ side: "buy", lot: 0.01, entry: 3600, stop: 3595, target: 3610, leverage: 100 });
    expect(r.valuePerDollar).toBe(1);
    expect(r.risk).toBe(5);
    expect(r.reward).toBe(10);
    expect(r.ratio).toBe(2);
    expect(r.margin).toBe(36);
  });
  it("flags a stop on the wrong side of a sell", () => {
    const r = calcTrade({ side: "sell", lot: 0.1, entry: 3600, stop: 3590, target: 3580, leverage: 100 });
    expect(r.stopValid).toBe(false);
    expect(r.reward).toBe(200);
  });
  it("never sizes below 0.01 lot", () => {
    expect(lotForRisk(50, 1, 10)).toBe(0.01);
    expect(lotForRisk(10000, 1, 5)).toBe(0.2);
  });
});

describe("hedging plan", () => {
  it("plans lots and levels from the amount and entry price", () => {
    const p = buildHedgePlan({ capital: 1000, entry: 3600, side: "buy", atr: 10 / 3, leverage: 100 });
    expect(p.gap).toBe(5);
    expect(p.lot).toBe(0.02);
    expect(p.hedgeLot).toBe(0.04);
    expect(p.target).toBe(3610);
    expect(p.targetProfit).toBe(20);
    expect(p.hedgePrice).toBe(3595);
    expect(p.hedgeExit).toBe(3585);
    expect(p.hedgeExitProfit).toBe(10);
    expect(p.maxLoss).toBe(20);
    expect(p.maxLossPercent).toBe(2);
    expect(p.warnings).toEqual([]);
  });
  it("mirrors the levels for a sell and warns when the amount is too small", () => {
    const p = buildHedgePlan({ capital: 100, entry: 3600, side: "sell", atr: 4, leverage: 100 });
    expect(p.lot).toBe(0.01);
    expect(p.hedgePrice).toBe(3606);
    expect(p.target).toBe(3588);
    expect(p.maxLoss).toBe(12);
    expect(p.warnings.length).toBeGreaterThan(0);
  });
});

describe("market hours", () => {
  const utc = (s: string) => Date.parse(s);
  it("is open on a weekday and closes at 17:00 New York", () => {
    const s = getMarketStatus(utc("2026-12-21T15:00:00Z"));
    expect(s.open).toBe(true);
    expect(s.nextChange).toBe(utc("2026-12-21T22:00:00Z"));
  });
  it("is closed on Saturday and reopens Sunday 18:00 New York", () => {
    const s = getMarketStatus(utc("2026-12-19T12:00:00Z"));
    expect(s.open).toBe(false);
    expect(s.reason).toBe("weekend");
    expect(s.nextChange).toBe(utc("2026-12-20T23:00:00Z"));
  });
  it("follows New York summer time", () => {
    expect(isMarketOpen(utc("2026-07-10T20:59:00Z"))).toBe(true);
    expect(isMarketOpen(utc("2026-07-10T21:00:00Z"))).toBe(false);
  });
  it("takes a daily one-hour break", () => {
    const s = getMarketStatus(utc("2026-12-22T22:30:00Z"));
    expect(s.open).toBe(false);
    expect(s.reason).toBe("daily-break");
    expect(s.nextChange).toBe(utc("2026-12-22T23:00:00Z"));
  });
});

describe("news reading", () => {
  it("reads gold falling on a hawkish Fed as bearish", () => {
    expect(scoreHeadline("Gold dips ahead of fresh U.S. inflation data; hawkish Fed outlook in focus").score).toBeLessThan(0);
  });
  it("reads gold rising on rate cut hopes as bullish", () => {
    expect(scoreHeadline("Gold rises as rate cut bets weaken dollar").score).toBeGreaterThan(0);
  });
  it("ignores unrelated headlines", () => {
    expect(scoreHeadline("Russia's LNG output set to hold steady").relevant).toBe(false);
  });
});

describe("signal", () => {
  const trend = (step: number): Candle[] =>
    Array.from({ length: 120 }, (_, i) => {
      const o = 3600 + i * step;
      const c = o + step;
      return { t: i * 60_000, o, h: Math.max(o, c) + 0.2, l: Math.min(o, c) - 0.2, c };
    });
  it("says buy in a steady rise and sell in a steady fall", () => {
    expect(analyze(trend(0.8), 0)?.plan.direction).toBe("buy");
    expect(analyze(trend(-0.8), 0)?.plan.direction).toBe("sell");
  });
  it("puts the stop below entry and targets above for a buy", () => {
    const p = analyze(trend(0.8), 0)?.plan;
    expect(p && p.stop < p.entry && p.tp1 > p.entry && p.tp3 > p.tp2).toBe(true);
  });
});
