/**
 * Timezone-safe helpers. Every schedule is entered as wall-clock time in the
 * shop timezone (SHOP_TZ) and persisted as an absolute UTC instant, so the
 * server's or the phone's own timezone never shifts an order.
 */
import { SHOP_TZ } from "./config";

const WD: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
const pad = (n: number) => String(n).padStart(2, "0");

export function partsInTz(date: Date, tz = SHOP_TZ) {
  const f = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    weekday: "short",
  });
  const o: Record<string, string> = {};
  for (const p of f.formatToParts(date)) o[p.type] = p.value;
  return {
    year: +o.year,
    month: +o.month,
    day: +o.day,
    hour: +o.hour % 24,
    minute: +o.minute,
    second: +o.second,
    weekday: WD[o.weekday] ?? 0,
  };
}

function offsetMs(date: Date, tz: string) {
  const p = partsInTz(date, tz);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - (date.getTime() - date.getMilliseconds());
}

/** Convert a wall-clock date+time in `tz` to the absolute UTC instant (DST-safe). */
export function zonedToUtc(dateStr: string, timeStr: string, tz = SHOP_TZ): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  const [h, mi] = timeStr.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, h, mi);
  const off1 = offsetMs(new Date(guess), tz);
  let ts = guess - off1;
  const off2 = offsetMs(new Date(ts), tz);
  if (off2 !== off1) ts = guess - off2;
  return new Date(ts);
}

export function localDateStr(date = new Date(), tz = SHOP_TZ) {
  const p = partsInTz(date, tz);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

export function localTimeStr(date = new Date(), tz = SHOP_TZ) {
  const p = partsInTz(date, tz);
  return `${pad(p.hour)}:${pad(p.minute)}`;
}

export function addDaysToDateStr(dateStr: string, n: number) {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

export function weekdayOfDateStr(dateStr: string) {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export const isValidDateStr = (s: unknown): s is string =>
  typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s));
export const isValidTimeStr = (s: unknown): s is string =>
  typeof s === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);

const LOCALE = "ar-EG-u-nu-latn";

export function formatDateTime(iso: string, tz = SHOP_TZ) {
  return new Intl.DateTimeFormat(LOCALE, {
    timeZone: tz,
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function formatTime(iso: string, tz = SHOP_TZ) {
  return new Intl.DateTimeFormat(LOCALE, { timeZone: tz, hour: "numeric", minute: "2-digit" }).format(
    new Date(iso)
  );
}

/** "08:30" -> "8:30 ص" */
export function formatTimeOfDay(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  const suffix = h < 12 ? "ص" : "م";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${pad(m)} ${suffix}`;
}

export function formatDateStr(dateStr: string) {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Intl.DateTimeFormat(LOCALE, { timeZone: "UTC", weekday: "long", day: "numeric", month: "short" }).format(
    new Date(Date.UTC(y, m - 1, d))
  );
}

export function relativeMinutes(iso: string, now = Date.now()) {
  const diff = Math.round((new Date(iso).getTime() - now) / 60000);
  if (Math.abs(diff) < 1) return "الآن";
  const abs = Math.abs(diff);
  const txt = abs < 60 ? `${abs} دقيقة` : abs < 1440 ? `${Math.round(abs / 60)} ساعة` : `${Math.round(abs / 1440)} يوم`;
  return diff > 0 ? `بعد ${txt}` : `منذ ${txt}`;
}

export const DAY_NAMES_AR = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
export const DAY_SHORT_AR = ["أحد", "اثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"];
