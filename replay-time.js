/**
 * Time helpers use IANA timezone names, so London and New York DST is automatic.
 * All market timestamps remain UTC milliseconds internally.
 */
export const TIMEZONES = {
  UTC: "UTC",
  Kampala: "Africa/Kampala",
  London: "Europe/London",
  NewYork: "America/New_York"
};

export function formatMarketTime(timestamp, timeZone = "Africa/Kampala") {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone, dateStyle: "medium", timeStyle: "medium", hour12: false
  }).format(new Date(timestamp));
}

export function zonedParts(timestamp, timeZone) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23"
  }).formatToParts(new Date(timestamp));
  return Object.fromEntries(parts.filter(p => p.type !== "literal").map(p => [p.type, Number(p.value)]));
}

export const DEFAULT_SESSIONS = [
  { name: "London", zone: "Europe/London", start: "08:00", end: "16:00", color: "#3986c8" },
  { name: "New York", zone: "America/New_York", start: "09:30", end: "16:00", color: "#d68b43" }
];

export function sessionIsActive(timestamp, session) {
  const p = zonedParts(timestamp, session.zone);
  const minute = p.hour * 60 + p.minute;
  const [sh, sm] = session.start.split(":").map(Number);
  const [eh, em] = session.end.split(":").map(Number);
  return minute >= sh * 60 + sm && minute < eh * 60 + em;
}
