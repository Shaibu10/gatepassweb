import type { PassStatus } from '../types/gatepass.ts';

const MS_PER_DAY = 86_400_000;

export function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatIso(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function isoToEpochMillisUtc(iso: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return dt.getTime();
}

export function epochMillisToIsoUtc(millis: number): string {
  const dt = new Date(millis);
  return formatIso(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export function addOneYearIso(registrationIso: string): string {
  const millis = isoToEpochMillisUtc(registrationIso);
  if (millis == null) return todayPlusOneYearIso();
  const dt = new Date(millis);
  const targetYear = dt.getUTCFullYear() + 1;
  const month = dt.getUTCMonth();
  const day = dt.getUTCDate();
  const next = new Date(Date.UTC(targetYear, month, day));
  // Handle Feb 29 -> Feb 28 on non-leap years cleanly (mirrors GregorianCalendar)
  if (next.getUTCMonth() !== month) {
    return formatIso(targetYear, month + 1, 28);
  }
  return formatIso(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate());
}

export function todayPlusOneYearIso(): string {
  return addOneYearIso(todayIso());
}

export function daysUntilExpiration(expirationIso: string, referenceIso: string = todayIso()): number {
  const expMillis = isoToEpochMillisUtc(expirationIso);
  const refMillis = isoToEpochMillisUtc(referenceIso);
  if (expMillis == null || refMillis == null) return -1;
  return Math.floor((expMillis - refMillis) / MS_PER_DAY);
}

export function evaluatePassStatus(expirationIso: string, referenceIso: string = todayIso()): PassStatus {
  const days = daysUntilExpiration(expirationIso, referenceIso);
  if (days < 0) return 'EXPIRED';
  if (days <= 30) return 'EXPIRING_SOON';
  return 'VALID';
}

export function formatDisplayDate(iso: string): string {
  const millis = isoToEpochMillisUtc(iso);
  if (millis == null) return iso;
  const dt = new Date(millis);
  const d = String(dt.getUTCDate()).padStart(2, '0');
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const y = dt.getUTCFullYear();
  return `${d}/${m}/${y}`;
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatReadableDate(iso: string): string {
  const millis = isoToEpochMillisUtc(iso);
  if (millis == null) return iso;
  const dt = new Date(millis);
  const d = String(dt.getUTCDate()).padStart(2, '0');
  const m = MONTH_NAMES[dt.getUTCMonth()];
  const y = dt.getUTCFullYear();
  return `${d} ${m} ${y}`;
}

export function parseFlexibleDateToIso(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // yyyy-MM-dd
  if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(trimmed)) {
    const [y, m, d] = trimmed.split('-').map(Number);
    const candidate = formatIso(y, m, d);
    if (isoToEpochMillisUtc(candidate) != null) return candidate;
  }

  // yyyy/MM/dd
  if (/^\d{4}\/\d{1,2}\/\d{1,2}$/.test(trimmed)) {
    const [y, m, d] = trimmed.split('/').map(Number);
    const candidate = formatIso(y, m, d);
    if (isoToEpochMillisUtc(candidate) != null) return candidate;
  }

  // dd/MM/yyyy or dd-MM-yyyy
  const dmyMatch = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(trimmed);
  if (dmyMatch) {
    const first = Number(dmyMatch[1]);
    const second = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    const [day, month] = second > 12 && first <= 12 ? [second, first] : [first, second];
    const candidate = formatIso(year, month, day);
    if (isoToEpochMillisUtc(candidate) != null) return candidate;
  }

  // Named month formats like "15 Nov 2027" or "Nov 15, 2027"
  const namedDmy = /^(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})$/.exec(trimmed);
  if (namedDmy) {
    const day = Number(namedDmy[1]);
    const monthIdx = MONTH_NAMES.findIndex((m) => m.toLowerCase() === namedDmy[2].toLowerCase());
    const year = Number(namedDmy[3]);
    if (monthIdx >= 0) {
      const candidate = formatIso(year, monthIdx + 1, day);
      if (isoToEpochMillisUtc(candidate) != null) return candidate;
    }
  }

  const namedMdy = /^([A-Za-z]{3})\s+(\d{1,2}),?\s+(\d{4})$/.exec(trimmed);
  if (namedMdy) {
    const monthIdx = MONTH_NAMES.findIndex((m) => m.toLowerCase() === namedMdy[1].toLowerCase());
    const day = Number(namedMdy[2]);
    const year = Number(namedMdy[3]);
    if (monthIdx >= 0) {
      const candidate = formatIso(year, monthIdx + 1, day);
      if (isoToEpochMillisUtc(candidate) != null) return candidate;
    }
  }

  return null;
}

export function generateInternalRegCode(
  stationLocation = '',
  registrationDateIso: string = todayIso(),
): string {
  const year = /^\d{4}/.test(registrationDateIso) ? registrationDateIso.slice(0, 4) : todayIso().slice(0, 4);
  const words = stationLocation
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  let stationPrefix = 'GATE';
  if (words.length > 0) {
    if (words[0].length >= 2 && words[0].length <= 5) {
      stationPrefix = words[0];
    } else {
      stationPrefix = words.map((w) => w[0]).join('').slice(0, 4) || 'GATE';
    }
  }

  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${stationPrefix}-${suffix}-${year}`;
}
