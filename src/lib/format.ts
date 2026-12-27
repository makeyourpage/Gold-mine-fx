const PRICE = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const fmtPrice = (n: number) => PRICE.format(n);
export const fmtMoney = (n: number) => `${n < 0 ? "-" : ""}$${PRICE.format(Math.abs(n))}`;
export const fmtSigned = (n: number) => `${n >= 0 ? "+" : "-"}${PRICE.format(Math.abs(n))}`;

/** Local time once the page is live in the browser; UTC before that so server and browser agree. */
export function fmtTime(ts: number, local: boolean, withDay = false): string {
  const d = new Date(ts);
  const opts: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit", hourCycle: "h23" };
  if (withDay) Object.assign(opts, { weekday: "short" });
  if (!local) opts.timeZone = "UTC";
  return new Intl.DateTimeFormat("en-GB", opts).format(d);
}
