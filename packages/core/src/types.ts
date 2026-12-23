import type { YearMonth } from "./month.js";

/** One row of a pension history: what one employer reported for one month. */
export interface Contribution {
  /** Employer (or "independiente") as printed on the record. */
  readonly employer: string;
  /** Employer tax id (NIT), when the record shows it. */
  readonly employerId?: string;
  readonly period: YearMonth;
  /** Days reported for the month, 0 to 30. */
  readonly days: number;
  /** Contribution base (IBC) in COP, when shown. */
  readonly salary?: number;
  /** Where the row came from, e.g. "page 3, row 12", so every finding can cite it. */
  readonly source?: string;
}

/** A job the person says they had, used to cross-check the record. */
export interface DeclaredJob {
  readonly employer: string;
  readonly from: YearMonth;
  readonly to: YearMonth;
}

export type Severity = "high" | "medium" | "low";

export type Finding =
  | {
      readonly kind: "gap";
      readonly severity: Severity;
      readonly from: YearMonth;
      readonly to: YearMonth;
      readonly months: number;
      readonly weeksAtStake: number;
      /** Declared jobs that cover part of this gap. Their presence makes the gap a likely error. */
      readonly declaredEmployers: readonly string[];
    }
  | {
      readonly kind: "partial-month";
      readonly severity: Severity;
      readonly period: YearMonth;
      readonly days: number;
      readonly weeksAtStake: number;
    }
  | {
      readonly kind: "simultaneous";
      readonly severity: Severity;
      readonly period: YearMonth;
      readonly employers: readonly string[];
      readonly reportedDays: number;
    }
  | {
      readonly kind: "missing-employer";
      readonly severity: Severity;
      readonly employer: string;
      readonly from: YearMonth;
      readonly to: YearMonth;
      readonly months: number;
    };

export interface MonthSummary {
  readonly period: YearMonth;
  /** Days that count toward weeks: capped at 30, simultaneous jobs count once. */
  readonly days: number;
  readonly employers: readonly string[];
}

export interface Report {
  readonly totalWeeks: number;
  readonly first: YearMonth | null;
  readonly last: YearMonth | null;
  readonly months: readonly MonthSummary[];
  readonly findings: readonly Finding[];
}
