import { fetchCandles, fetchNews, fetchQuote } from "./market.ts";
import { toTimeframe } from "./market-types.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const url = new URL(req.url);
  const action = url.searchParams.get("action");
  try {
    const data =
      action === "quote" ? await fetchQuote()
      : action === "candles" ? await fetchCandles(toTimeframe(url.searchParams.get("tf")))
      : action === "news" ? await fetchNews()
      : null;
    if (!data) return Response.json({ error: "Unknown action" }, { status: 400, headers: cors });
    return Response.json(data, { headers: { ...cors, "Cache-Control": "no-store" } });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Server error" }, { status: 500, headers: cors });
  }
});
