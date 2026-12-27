import type { YearMonth } from "./month.js";

/** Why a reported month does not count. Each cause has a different claim. */
export type PaymentIssue =
  /** The employer reported the month and did not pay it, or paid less than it owed. */
  | "employer-debt"
  /** Paid, but the fund has no record of the job. */
  | "unregistered-job"
  /** The payment was used for another month. */
  | "applied-elsewhere"
  /** The payment belongs to, or went back to, a private fund. */
  | "other-fund"
  /** A late payment as an independent worker. */
  | "self-employed-late"
  /** The State subsidy for the month was missing or returned. */
  | "subsidy"
  /** Received, still being verified. */
  | "in-process"
  /** Reported and not counted, with no known reason. */
  | "unexplained";

/** One row of a pension history: what one employer reported for one month. */
export interface Contribution {
  /** Employer (or "independiente") as printed on the record. */
  readonly employer: string;
  /** Employer tax id (NIT), when the record shows it. */
  readonly employerId?: string;
  readonly period: YearMonth;
  /** Days that count for the month: 0 to 30, or the calendar days before 1995. */
  readonly days: number;
  /** Days the employer reported, when the record shows them apart from the days paid. */
  readonly reportedDays?: number;
  /** Why reported days were not counted, read from the record's own observation. */
  readonly issue?: PaymentIssue;
  /** The observation as printed. */
  readonly note?: string;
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
      /** Reported by the employer and not counted by the fund. */
      readonly kind: "unpaid";
      readonly severity: Severity;
      readonly employer: string;
      readonly issue: PaymentIssue;
      readonly note?: string;
      readonly from: YearMonth;
      readonly to: YearMonth;
      readonly months: number;
      /** Days each month should count, from `from` to `to`. */
      readonly days: readonly number[];
      readonly weeksAtStake: number;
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
  /** Days that count toward weeks: capped at a full month, simultaneous jobs count once. */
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
