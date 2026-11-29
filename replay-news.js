/**
 * News events are stored independently of price data.
 * Import JSON arrays or CSV with scheduledTime/title/currency/impact columns.
 */
export function parseNews(text, filename = "") {
  if (filename.toLowerCase().endsWith(".json") || text.trim().startsWith("[")) {
    const data = JSON.parse(text);
    return data.map(normalizeEvent).filter(Boolean).sort((a, b) => a.time - b.time);
  }
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter(Boolean);
  const headers = splitCsvLine(lines.shift()).map(x => x.trim().replace(/^"|"$ /g, ""));
  return lines.map(line => {
    const cells = splitCsvLine(line);
    const raw = Object.fromEntries(headers.map((h, i) => [h, (cells[i] || "").replace(/^"|"$/g, "")]));
    return normalizeEvent(raw);
  }).filter(Boolean).sort((a, b) => a.time - b.time);
}

function normalizeEvent(raw) {
  const time = Date.parse(raw.scheduledTime || raw.time || raw.datetime || raw.date);
  if (!Number.isFinite(time)) return null;
  return {
    id: raw.id || crypto.randomUUID(),
    time, title: raw.title || raw.event || "Economic event",
    currency: (raw.currency || raw.ccy || "").toUpperCase(),
    impact: (raw.impact || "unknown").toLowerCase(),
    forecast: raw.forecast || "", previous: raw.previous || "",
    actual: raw.actual || "", source: raw.source || ""
  };
}

export function newsInRange(events, from, to, currencies = []) {
  return events.filter(e => e.time >= from && e.time <= to &&
    (!currencies.length || currencies.includes(e.currency)));
}

function splitCsvLine(line) {
  const cells=[]; let value="",quoted=false;
  for(let i=0;i<line.length;i++){const ch=line[i];if(ch==='"'&&line[i+1]==='"'&&quoted){value+='"';i++}else if(ch==='"'){quoted=!quoted}else if(ch===","&&!quoted){cells.push(value);value=""}else value+=ch}
  cells.push(value);return cells;
}
