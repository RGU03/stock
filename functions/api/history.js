export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const symbol = (url.searchParams.get("symbol") || "").trim().toUpperCase();
  const interval = url.searchParams.get("interval") || "1d";
  const range = url.searchParams.get("range") || "5y";
  const allowedIntervals = new Set(["1m", "5m", "15m", "30m", "60m", "1d", "1wk", "1mo"]);
  const allowedRanges = new Set(["1d", "5d", "1mo", "3mo", "6mo", "1y", "2y", "5y", "10y", "max"]);
  if (!/^[A-Z0-9.^=_-]{1,30}$/.test(symbol)) return json({ error: "Símbolo no válido." }, 400);
  if (!allowedIntervals.has(interval) || !allowedRanges.has(range)) return json({ error: "Intervalo o rango no permitido." }, 400);
  const endpoint = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=${interval}&range=${range}&events=div%2Csplits`;
  try {
    const response = await fetch(endpoint, { headers: { "User-Agent": "Mozilla/5.0 (compatible; PersonalStockAnalyzer/1.0)" } });
    if (!response.ok) return json({ error: `Yahoo Finance respondió con código ${response.status}.` }, 502);
    const payload = await response.json();
    const result = payload?.chart?.result?.[0];
    if (!result) return json({ error: payload?.chart?.error?.description || "No hay datos disponibles para ese símbolo." }, 404);
    const timestamps = result.timestamp || [];
    const quote = result.indicators?.quote?.[0] || {};
    const adj = result.indicators?.adjclose?.[0]?.adjclose || [];
    const bars = timestamps.map((time, i) => ({
      time,
      open: quote.open?.[i],
      high: quote.high?.[i],
      low: quote.low?.[i],
      close: quote.close?.[i],
      volume: quote.volume?.[i] || 0,
      adjustedClose: adj[i] ?? null
    })).filter(b => [b.open, b.high, b.low, b.close].every(v => Number.isFinite(v)));
    return json({ symbol, interval, range, currency: result.meta?.currency || null, exchange: result.meta?.exchangeName || null, bars });
  } catch (error) {
    return json({ error: "No se pudo conectar con Yahoo Finance. Inténtalo de nuevo más tarde." }, 502);
  }
}
function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=60" } });
}