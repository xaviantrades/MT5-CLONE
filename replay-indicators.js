/** Pure indicator calculations. Input candles must be chronological. */
export function movingAverage(candles, period = 20, type = "SMA") {
  const output = [];
  const values = [];
  let ema = null;
  const alpha = 2 / (period + 1);
  for (const candle of candles) {
    values.push(candle.close);
    if (type === "EMA") {
      ema = ema === null ? candle.close : candle.close * alpha + ema * (1 - alpha);
      if (values.length >= period) output.push({ time: candle.time, value: ema });
    } else if (values.length >= period) {
      output.push({ time: candle.time, value: values.slice(-period).reduce((a, b) => a + b, 0) / period });
    }
  }
  return output;
}

/** A confirmed 5-bar fractal is only emitted after the two right-side bars exist. */
export function fractals(candles, left = 2, right = 2) {
  const highs = [], lows = [];
  for (let i = left; i < candles.length - right; i++) {
    const c = candles[i];
    const before = candles.slice(i - left, i);
    const after = candles.slice(i + 1, i + right + 1);
    if (before.every(x => c.high > x.high) && after.every(x => c.high > x.high)) highs.push({ time: c.time, value: c.high });
    if (before.every(x => c.low < x.low) && after.every(x => c.low < x.low)) lows.push({ time: c.time, value: c.low });
  }
  return { highs, lows };
}

export function periodHighLow(candles, periodSeconds) {
  const groups = new Map();
  for (const c of candles) {
    const bucket = Math.floor(c.time / periodSeconds) * periodSeconds;
    let g = groups.get(bucket);
    if (!g) groups.set(bucket, g = { time: bucket, high: c.high, low: c.low });
    else { g.high = Math.max(g.high, c.high); g.low = Math.min(g.low, c.low); }
  }
  return [...groups.values()];
}
