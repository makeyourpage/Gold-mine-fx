import { queryOptions } from "@tanstack/react-query";
import { getCandles, getNews, getQuote } from "./market.functions";
import type { TimeframeId } from "./market-types";

export const quoteOptions = queryOptions({
  queryKey: ["quote"],
  queryFn: () => getQuote(),
  refetchInterval: 5000,
  staleTime: 4000,
});

export const candlesOptions = (tf: TimeframeId) =>
  queryOptions({
    queryKey: ["candles", tf],
    queryFn: () => getCandles(tf),
    refetchInterval: tf === "1m" ? 15_000 : 30_000,
    staleTime: 4000,
  });

export const newsOptions = queryOptions({
  queryKey: ["news"],
  queryFn: () => getNews(),
  refetchInterval: 180_000,
  staleTime: 120_000,
});
