// Pure logic shared by the Worker and the local Node tests. No secrets here.

export const REMINDER_WINDOWS = [21, 14, 7, 3, 1, 0];
export const DEFAULT_REMINDER_DAYS = [7, 3, 1, 0];
export const DEFAULT_DAILY_TIME = "09:00";

export function isValidDateString(s) {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + "T00:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

// Whole days from today (local date string yyyy-MM-dd) until expiry date.
export function daysUntil(expiry, todayStr) {
  const a = Date.parse(todayStr + "T00:00:00Z");
  const b = Date.parse(expiry + "T00:00:00Z");
  return Math.round((b - a) / 86400000);
}

// Group non-finished items into the reminder windows they have reached.
// An item belongs to the smallest selected window >= days left (and >= 0),
// or "expired" when past expiry. Returns {expired:[], byWindow:{21:[],...}}.
export function groupByReminderWindow(items, todayStr, selectedDays) {
  const selected = [...selectedDays].filter((d) => REMINDER_WINDOWS.includes(d)).sort((x, y) => x - y);
  const out = { expired: [], byWindow: {} };
  for (const w of selected) out.byWindow[w] = [];
  for (const item of items) {
    if (item.finished) continue;
    const left = daysUntil(item.expiry, todayStr);
    if (left < 0) { out.expired.push({ ...item, days_left: left }); continue; }
    const win = selected.find((w) => left <= w);
    if (win !== undefined) out.byWindow[win].push({ ...item, days_left: left });
  }
  return out;
}

// Items expiring within `within` days (including already expired), non-finished.
export function expiringWithin(items, todayStr, within = 21) {
  return items
    .filter((i) => !i.finished)
    .map((i) => ({ ...i, days_left: daysUntil(i.expiry, todayStr) }))
    .filter((i) => i.days_left <= within)
    .sort((a, b) => a.days_left - b.days_left);
}

export function sanitizeReminderDays(days) {
  if (!Array.isArray(days)) return [...DEFAULT_REMINDER_DAYS];
  const clean = [...new Set(days.map(Number))].filter((d) => REMINDER_WINDOWS.includes(d));
  return clean.sort((a, b) => b - a);
}

export function isValidTime(s) {
  return typeof s === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
}

// --- Passcode hashing (WebCrypto, available in Workers and Node 20+) ---
const enc = new TextEncoder();
function toHex(buf) {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
export function randomHex(bytes = 16) {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return toHex(arr.buffer);
}
export async function hashPasscode(passcode, saltHex) {
  const data = enc.encode(saltHex + ":" + passcode);
  // Iterate to slow down guessing; still fast enough for a family passcode.
  let digest = await crypto.subtle.digest("SHA-256", data);
  for (let i = 0; i < 10000; i++) {
    digest = await crypto.subtle.digest("SHA-256", digest);
  }
  return toHex(digest);
}
export function timingSafeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
export async function hashToken(token) {
  return toHex(await crypto.subtle.digest("SHA-256", enc.encode(token)));
}

// Parse the vision model's reply into {name_zh, name_en, expiry}; nulls when
// unreadable. Never invents: invalid expiry formats become null.
export function fixExpiryYear(v) {
  const [y, m, d] = v.split("-").map(Number);
  if (y >= 2026) return v;
  // e.g. 2016-01-27 was probably printed 27.01.16 = 2027-01-16 (YY.MM.DD)
  const alt = `20${String(d).padStart(2, "0")}-${String(m).padStart(2, "0")}-${String(y % 100).padStart(2, "0")}`;
  return isValidDateString(alt) && Number(alt.slice(0, 4)) >= 2026 ? alt : v;
}
export function parseRecognition(text) {
  const empty = { name_zh: null, name_en: null, expiry: null };
  if (!text) return empty;
  const match = String(text).match(/\{[\s\S]*\}/);
  if (!match) return empty;
  let obj;
  try { obj = JSON.parse(match[0]); } catch { return empty; }
  const clean = (v) => (typeof v === "string" && v.trim() ? v.trim() : null);
  const expiry = clean(obj.expiry);
  return {
    name_zh: clean(obj.name_zh),
    name_en: clean(obj.name_en),
    expiry: expiry && isValidDateString(expiry) ? fixExpiryYear(expiry) : null,
    date_type: obj.date_type === "best_before" ? "best_before" : "expiry",
  };
}
