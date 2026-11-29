/**
 * Historical market-data loader.
 * Supports the supplied OHLC CSV format and common timestamp/price tick CSVs.
 * OHLC rows are not converted into fake ticks: their source resolution is kept.
 */
export async function loadMarketFile(file) {
  const text = await file.text();
  return parseMarketCsv(text);
}

export function parseMarketCsv(source) {
  const lines = source.replace(/^\uFEFF/, "").split(/\r?\n/).filter(line => line.trim());
  if (lines.length < 2) throw new Error("The CSV file has no data rows.");

  const headers = splitCsvLine(lines[0]).map(value => value.trim().replace(/[<>]/g, "").toUpperCase());
  const index = name => headers.indexOf(name);
  const rows = [];

  const tickerIndex = index("TICKER") >= 0 ? index("TICKER") : index("SYMBOL");
  const dateIndex = index("DTYYYYMMDD") >= 0 ? index("DTYYYYMMDD") : index("DATE");
  const timeIndex = index("TIME");
  const timestampIndex = index("TIMESTAMP") >= 0 ? index("TIMESTAMP") : index("DATETIME");
  const openIndex = index("OPEN");
  const highIndex = index("HIGH");
  const lowIndex = index("LOW");
  const closeIndex = index("CLOSE");
  const bidIndex = index("BID");
  const askIndex = index("ASK");
  const priceIndex = index("PRICE") >= 0 ? index("PRICE") : index("LAST");
  const volumeIndex = index("VOL") >= 0 ? index("VOL") : index("VOLUME");

  const isOhlc = [openIndex, highIndex, lowIndex, closeIndex].every(i => i >= 0);
  const isTick = !isOhlc && (priceIndex >= 0 || bidIndex >= 0);
  if (!isOhlc && !isTick) {
    throw new Error("Unsupported CSV columns. Expected OPEN/HIGH/LOW/CLOSE or PRICE/BID tick columns.");
  }

  for (let lineNumber = 1; lineNumber < lines.length; lineNumber++) {
    const cells = splitCsvLine(lines[lineNumber]);
    if (cells.length < headers.length) continue;

    const symbol = tickerIndex >= 0 ? cells[tickerIndex].trim() : "UNKNOWN";
    const timestamp = parseTimestamp(
      timestampIndex >= 0 ? cells[timestampIndex] : "",
      dateIndex >= 0 ? cells[dateIndex] : "",
      timeIndex >= 0 ? cells[timeIndex] : ""
    );
    if (!Number.isFinite(timestamp)) continue;

    const volume = volumeIndex >= 0 ? Number(cells[volumeIndex]) || 0 : 0;
    if (isOhlc) {
      const bar = {
        kind: "bar", symbol, timestamp,
        open: Number(cells[openIndex]), high: Number(cells[highIndex]),
        low: Number(cells[lowIndex]), close: Number(cells[closeIndex]), volume
      };
      if ([bar.open, bar.high, bar.low, bar.close].every(Number.isFinite)) rows.push(bar);
    } else {
      const bid = bidIndex >= 0 ? Number(cells[bidIndex]) : Number(cells[priceIndex]);
      const ask = askIndex >= 0 ? Number(cells[askIndex]) : bid;
      if (Number.isFinite(bid)) rows.push({ kind: "tick", symbol, timestamp, bid, ask, price: bid, volume });
    }
  }

  rows.sort((a, b) => a.timestamp - b.timestamp);
  if (!rows.length) throw new Error("No valid market-data rows were found.");
  return {
    rows,
    kind: isOhlc ? "ohlc" : "tick",
    symbols: [...new Set(rows.map(row => row.symbol))],
    start: rows[0].timestamp,
    end: rows[rows.length - 1].timestamp,
    sourceSeconds: isOhlc ? inferBarSeconds(rows) : 0
  };
}

function splitCsvLine(line) {
  // Handles quoted CSV fields, including commas inside quoted text.
  const result = [];
  let value = "", quoted = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"' && line[i + 1] === '"' && quoted) { value += '"'; i++; }
    else if (char === '"') quoted = !quoted;
    else if (char === "," && !quoted) { result.push(value); value = ""; }
    else value += char;
  }
  result.push(value);
  return result;
}

function parseTimestamp(dateTime, date, time) {
  if (dateTime) {
    const numeric = Number(dateTime);
    if (Number.isFinite(numeric)) return numeric > 1e12 ? numeric : numeric * 1000;
    const parsed = Date.parse(dateTime);
    if (Number.isFinite(parsed)) return parsed;
  }
  const d = String(date).replace(/[^0-9]/g, "");
  const t = String(time || "000000").replace(/[^0-9]/g, "").padStart(6, "0");
  if (d.length !== 8 || t.length < 6) return NaN;
  // The supplied DTYYYYMMDD/TIME data is interpreted as UTC.
  return Date.UTC(
    Number(d.slice(0, 4)), Number(d.slice(4, 6)) - 1, Number(d.slice(6, 8)),
    Number(t.slice(0, 2)), Number(t.slice(2, 4)), Number(t.slice(4, 6))
  );
}

function inferBarSeconds(rows) {
  for (let i = 1; i < rows.length; i++) {
    const delta = (rows[i].timestamp - rows[i - 1].timestamp) / 1000;
    if (delta > 0) return delta;
  }
  return 60;
}
