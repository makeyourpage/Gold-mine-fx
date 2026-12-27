// Spot gold trades Sunday 18:00 to Friday 17:00 New York time,
// with a one-hour daily break from 17:00 to 18:00 Monday to Thursday.
const NY = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  weekday: "short",
  hour: "numeric",
  minute: "numeric",
  hourCycle: "h23",
});
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const CLOSE = 17 * 60;
const REOPEN = 18 * 60;

function nyParts(ms: number): { day: number; mins: number } {
  let day = 0;
  let hour = 0;
  let minute = 0;
  for (const p of NY.formatToParts(new Date(ms))) {
    if (p.type === "weekday") day = DAYS.indexOf(p.value);
    if (p.type === "hour") hour = Number(p.value) % 24;
    if (p.type === "minute") minute = Number(p.value);
  }
  return { day, mins: hour * 60 + minute };
}

export function isMarketOpen(ms: number): boolean {
  const { day, mins } = nyParts(ms);
  if (day === 6) return false;
  if (day === 0) return mins >= REOPEN;
  if (day === 5) return mins < CLOSE;
  return mins < CLOSE || mins >= REOPEN;
}

export type MarketStatus = {
  open: boolean;
  /** When the market next opens (if closed) or closes (if open). */
  nextChange: number;
  reason: "open" | "weekend" | "daily-break";
};

export function getMarketStatus(ms: number): MarketStatus {
  const open = isMarketOpen(ms);
  let t = Math.floor(ms / 60_000) * 60_000 + 60_000;
  for (let i = 0; i < 60 * 24 * 4 && isMarketOpen(t) === open; i++) t += 60_000;
  const { day } = nyParts(ms);
  const reason = open ? "open" : day === 5 || day === 6 || day === 0 ? "weekend" : "daily-break";
  return { open, nextChange: t, reason };
}

export function formatCountdown(msLeft: number): string {
  const s = Math.max(0, Math.floor(msLeft / 1000));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return d > 0 ? `${d}d ${pad(h)}:${pad(m)}:${pad(sec)}` : `${pad(h)}:${pad(m)}:${pad(sec)}`;
}
