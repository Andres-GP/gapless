/** A calendar month. Months are the unit Colombian pension records are kept in. */
export interface YearMonth {
  readonly year: number;
  /** 1 to 12. */
  readonly month: number;
}

/** Days a full month counts for, whatever its length (PILA convention). */
export const DAYS_PER_MONTH = 30;
export const DAYS_PER_WEEK = 7;

export function ym(year: number, month: number): YearMonth {
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    throw new RangeError(`invalid month: ${String(year)}-${String(month)}`);
  }
  return { year, month };
}

/** Months since year 0, so months can be compared and subtracted. */
export function ordinal(m: YearMonth): number {
  return m.year * 12 + (m.month - 1);
}

export function fromOrdinal(n: number): YearMonth {
  return { year: Math.floor(n / 12), month: (n % 12) + 1 };
}

export function key(m: YearMonth): string {
  return `${String(m.year)}-${String(m.month).padStart(2, "0")}`;
}

export function compare(a: YearMonth, b: YearMonth): number {
  return ordinal(a) - ordinal(b);
}

/** Inclusive list of months from `from` to `to`. */
export function range(from: YearMonth, to: YearMonth): YearMonth[] {
  const out: YearMonth[] = [];
  for (let n = ordinal(from); n <= ordinal(to); n++) out.push(fromOrdinal(n));
  return out;
}

export function daysInMonth(m: YearMonth): number {
  return new Date(Date.UTC(m.year, m.month, 0)).getUTCDate();
}

/**
 * Most days a month can count for. Records before 1995 are kept in date ranges and count calendar
 * days; from 1995 on, every month counts for 30.
 */
export function monthCap(m: YearMonth): number {
  return m.year < 1995 ? Math.max(DAYS_PER_MONTH, daysInMonth(m)) : DAYS_PER_MONTH;
}

export function weeks(days: number): number {
  return days / DAYS_PER_WEEK;
}
