import type { Timestamp } from 'firebase/firestore';

export type TimePeriodWindow = 'all' | 'daily' | 'weekly' | 'monthly';

export function timestampToDate(ts?: Timestamp | null): Date | null {
  if (!ts || typeof ts.toDate !== 'function') return null;
  try {
    return ts.toDate();
  } catch {
    return null;
  }
}

/**
 * Indian Financial Year runs from April 1 to March 31.
 * Example: Apr 2026 - Mar 2027 => "FY 2026-27".
 */
export function getFinancialYearForDate(date: Date): string {
  const monthIndex = date.getMonth(); // 0 = Jan, 3 = Apr
  const year = date.getFullYear();
  const startYear = monthIndex >= 3 ? year : year - 1;
  const endShort = String(startYear + 1).slice(-2);
  return `FY ${startYear}-${endShort}`;
}

export function getCurrentFinancialYear(now = new Date()): string {
  return getFinancialYearForDate(now);
}

export function getFinancialYearRangeLabel(fy: string): string {
  const match = /^FY\s+(\d{4})-(\d{2})$/.exec(fy.trim());
  if (!match) return 'Apr – Mar';
  const startYear = Number(match[1]);
  return `1 Apr ${startYear} – 31 Mar ${startYear + 1}`;
}

export function getRecentFinancialYears(count = 4, now = new Date()): string[] {
  const current = getCurrentFinancialYear(now);
  const startMatch = /^FY\s+(\d{4})/.exec(current);
  const currentStart = startMatch ? Number(startMatch[1]) : now.getFullYear();
  const list: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const sy = currentStart - i;
    list.push(`FY ${sy}-${String(sy + 1).slice(-2)}`);
  }
  return list;
}

export function isWithinTimeWindow(
  date: Date | null,
  window: TimePeriodWindow,
  now = new Date(),
): boolean {
  if (window === 'all') return true;
  if (!date) return false;

  const diffMs = now.getTime() - date.getTime();
  if (diffMs < 0) return true;

  if (window === 'daily') {
    const sameDay =
      date.getFullYear() === now.getFullYear() &&
      date.getMonth() === now.getMonth() &&
      date.getDate() === now.getDate();
    return sameDay || diffMs <= 24 * 60 * 60 * 1000;
  }
  if (window === 'weekly') {
    return diffMs <= 7 * 24 * 60 * 60 * 1000;
  }
  if (window === 'monthly') {
    const sameMonth =
      date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
    return sameMonth || diffMs <= 30 * 24 * 60 * 60 * 1000;
  }
  return true;
}

export function formatReadableTs(ts?: Timestamp | null): string {
  const d = timestampToDate(ts);
  if (!d) return 'Just now';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
