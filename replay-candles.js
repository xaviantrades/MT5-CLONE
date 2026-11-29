/**
 * Timeframe candle aggregation.
 * Input timestamps are milliseconds. Buckets are aligned to UTC epoch boundaries.
 */
export function timeframeSeconds(value) {
  const match = String(value).trim().match(/^(\d+(?:\.\d+)?)\s*(s|sec|m|min|h|hr|d|day|w|week)$/i);
  if (!match) throw new Error("Use a timeframe such as 10s, 1m, 4h or 1d.");
  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  const multiplier = unit.startsWith("s") ? 1 : unit.startsWith("m") ? 60 :
    unit.startsWith("h") ? 3600 : unit.startsWith("d") ? 86400 : 604800;
  const seconds = amount * multiplier;
  if (!Number.isFinite(seconds) || seconds <= 0 || seconds > 31536000) throw new Error("Invalid timeframe.");
  return seconds;
}

export function buildCandles(rows, timeframe, sourceKind = "tick") {
  const seconds = timeframeSeconds(timeframe);
  const duration = seconds * 1000;
  const buckets = new Map();

  for (const row of rows) {
    const time = Math.floor(row.timestamp / duration) * duration;
    let candle = buckets.get(time);
    if (row.kind === "bar" || sourceKind === "ohlc") {
      if (!candle) {
        candle = { time: time / 1000, open: row.open, high: row.high, low: row.low, close: row.close, volume: row.volume || 0 };
        buckets.set(time, candle);
      } else {
        candle.high = Math.max(candle.high, row.high);
        candle.low = Math.min(candle.low, row.low);
        candle.close = row.close;
        candle.volume += row.volume || 0;
      }
    } else {
      const price = Number(row.bid ?? row.price);
      if (!Number.isFinite(price)) continue;
      if (!candle) {
        candle = { time: time / 1000, open: price, high: price, low: price, close: price, volume: row.volume || 0 };
        buckets.set(time, candle);
      } else {
        candle.high = Math.max(candle.high, price);
        candle.low = Math.min(candle.low, price);
        candle.close = price;
        candle.volume += row.volume || 0;
      }
    }
  }
  return [...buckets.values()].sort((a, b) => a.time - b.time);
}

export function updateCandle(current, row, timeframe) {
  const bucket = Math.floor(row.timestamp / (timeframeSeconds(timeframe) * 1000)) * timeframeSeconds(timeframe);
  const price = Number(row.bid ?? row.price ?? row.close);
  if (!current || current.time !== bucket) {
    if (row.kind === "bar") return {
      time: bucket, open: row.open, high: row.high, low: row.low, close: row.close, volume: row.volume || 0
    };
    return { time: bucket, open: price, high: price, low: price, close: price, volume: row.volume || 0 };
  }
  if (row.kind === "bar") {
    current.high = Math.max(current.high, row.high);
    current.low = Math.min(current.low, row.low);
    current.close = row.close;
  } else {
    current.high = Math.max(current.high, price);
    current.low = Math.min(current.low, price);
    current.close = price;
  }
  current.volume += row.volume || 0;
  return current;
}
