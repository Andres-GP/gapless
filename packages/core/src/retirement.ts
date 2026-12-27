import { monthsOf } from "./analyze.js";
import {
  DAYS_PER_MONTH,
  DAYS_PER_WEEK,
  daysInMonth,
  fromOrdinal,
  ordinal,
  weeks,
  ym,
  type YearMonth,
} from "./month.js";
import type { Finding, MonthSummary } from "./types.js";

export type Sex = "female" | "male";
/** Where the person contributes: Colpensiones or a private fund. */
export type PensionSystem = "public" | "private";

export interface RetirementProfile {
  readonly sex: Sex;
  readonly birth: YearMonth;
  readonly system: PensionSystem;
}

export interface Retirement {
  /** First month that meets both age and weeks, contributing every month from now on. */
  readonly date: YearMonth;
  /** Weeks the law asks for in that month. */
  readonly requiredWeeks: number;
  /** Weeks still to contribute to reach them. */
  readonly missingWeeks: number;
  /** What decides the date: the last requirement to be met. */
  readonly limitedBy: "age" | "weeks" | "none";
  /** Weeks counted when Ley 2381 starts. */
  readonly weeksAtReform: number;
  /** Whether those weeks keep the person under Ley 100 (art. 75, Ley 2381 de 2024). */
  readonly keepsOldRules: boolean;
}

/** Ley 2381 de 2024 takes effect on 1 April 2027 (Sentencia C-264 de 2026). */
export const REFORM_START: YearMonth = ym(2027, 4);
/** Ley 100, art. 33, and Ley 2381, art. 32. */
export const RETIREMENT_AGE: Record<Sex, number> = { female: 57, male: 62 };
/** Weeks at `REFORM_START` that keep a person under Ley 100. Ley 2381, art. 75. */
export const TRANSITION_WEEKS: Record<Sex, number> = { female: 750, male: 900 };

/**
 * Minimum weeks for a pension in a given year.
 *
 * - Colpensiones, and everyone under Ley 2381: 1,300. For women, 1,250 in 2026 and 25 fewer each
 *   year down to 1,000 in 2036 (Sentencia C-197 de 2023; Ley 2381, art. 32).
 * - Private funds under Ley 100 (minimum pension guarantee, art. 65): 1,150. For women, 15 fewer
 *   each year from 2026 down to 1,000 in 2035 (Sentencia C-054 de 2024).
 */
export function requiredWeeks(sex: Sex, system: PensionSystem, year: number): number {
  const base = system === "public" ? 1300 : 1150;
  if (sex === "male" || year < 2026) return base;
  const cut = system === "public" ? 50 + 25 * (year - 2026) : 15 * (year - 2025);
  return Math.max(1000, base - cut);
}

/**
 * Weeks counting calendar days, 365 or 366 a year (Corte Suprema, SL138-2024). The record keeps
 * counting months of 30 days, so full months fall short by up to a day each.
 */
export function calendarWeeks(months: readonly MonthSummary[]): number {
  return weeks(
    months.reduce((sum, m) => sum + (m.days >= DAYS_PER_MONTH ? daysInMonth(m.period) : m.days), 0),
  );
}

/** The history as it would look if every given finding were corrected to full months. */
export function withRecovered(
  months: readonly MonthSummary[],
  findings: readonly Finding[],
): MonthSummary[] {
  const byMonth = new Map(months.map((m) => [ordinal(m.period), m]));
  for (const f of findings) {
    if (f.kind === "simultaneous") continue;
    for (const [i, period] of monthsOf(f).entries()) {
      const n = ordinal(period);
      const now = byMonth.get(n);
      const days = f.kind === "unpaid" ? (f.days[i] ?? 0) : DAYS_PER_MONTH;
      byMonth.set(n, { period, employers: [], ...now, days: Math.max(now?.days ?? 0, days) });
    }
  }
  return [...byMonth.entries()].sort(([a], [b]) => a - b).map(([, m]) => m);
}

/** When a person could retire if they contribute every full month after `now`. */
export function projectRetirement(
  months: readonly MonthSummary[],
  { sex, birth, system }: RetirementProfile,
  now: YearMonth,
): Retirement {
  const start = ordinal(now);
  const reform = ordinal(REFORM_START);
  const ofAge = ordinal(birth) + RETIREMENT_AGE[sex] * 12;
  const past = months.filter((m) => ordinal(m.period) <= start);
  const total = past.reduce((sum, m) => sum + m.days, 0);
  // Whole numbers of days, so nobody misses the mark by a rounding error.
  const daysAt = (n: number) => total + (n - start) * DAYS_PER_MONTH;

  const atReform =
    start < reform
      ? daysAt(reform - 1)
      : past.reduce((sum, m) => sum + (ordinal(m.period) < reform ? m.days : 0), 0);
  const keepsOldRules = atReform >= TRANSITION_WEEKS[sex] * DAYS_PER_WEEK;
  const needed = (n: number) => {
    const rules = n < reform || keepsOldRules ? system : "public";
    return requiredWeeks(sex, rules, fromOrdinal(n).year);
  };
  const enough = (n: number) => daysAt(n) >= needed(n) * DAYS_PER_WEEK;

  let n = start;
  while (n < ofAge || !enough(n)) n++;
  const required = needed(n);
  return {
    date: fromOrdinal(n),
    requiredWeeks: required,
    missingWeeks: Math.max(0, required - weeks(total)),
    limitedBy: n === start ? "none" : n === ofAge ? "age" : "weeks",
    weeksAtReform: weeks(atReform),
    keepsOldRules,
  };
}
