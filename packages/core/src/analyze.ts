import {
  DAYS_PER_MONTH,
  compare,
  daysInMonth,
  fromOrdinal,
  key,
  monthCap,
  ordinal,
  range,
  weeks,
  type YearMonth,
} from "./month.js";
import type {
  Contribution,
  DeclaredJob,
  Finding,
  MonthSummary,
  PaymentIssue,
  Report,
  Severity,
} from "./types.js";

export interface AnalyzeOptions {
  /** Jobs the person remembers having. Turns gaps into concrete, checkable claims. */
  readonly declaredJobs?: readonly DeclaredJob[];
}

const SEVERITY_ORDER: Record<Severity, number> = { high: 0, medium: 1, low: 2 };

function normalizeName(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/\b(s\.?\s?a\.?\s?s|s\.?\s?a|ltda|limitada|sas)\b\.?/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * People type "Andina", the record prints "COMERCIALIZADORA ANDINA S.A.S.". A declared name
 * matches when all of its words are in the printed one.
 */
function sameEmployer(declared: string, printed: string): boolean {
  if (declared === printed) return true;
  const words = new Set(printed.split(" "));
  return declared.length >= 3 && declared.split(" ").every((w) => words.has(w));
}

function validate(c: Contribution): void {
  if (!Number.isFinite(c.days) || c.days < 0 || c.days > monthCap(c.period)) {
    throw new RangeError(
      `days must be between 0 and ${String(monthCap(c.period))}, got ${String(c.days)} for ${key(c.period)}`,
    );
  }
}

function summarize(contributions: readonly Contribution[]): MonthSummary[] {
  const byMonth = new Map<number, { days: number; employers: Set<string> }>();
  for (const c of contributions) {
    validate(c);
    const n = ordinal(c.period);
    const entry = byMonth.get(n) ?? { days: 0, employers: new Set<string>() };
    entry.days += c.days;
    if (c.days > 0) entry.employers.add(c.employer);
    byMonth.set(n, entry);
  }
  return [...byMonth.entries()]
    .sort(([a], [b]) => a - b)
    .map(([n, { days, employers }]) => ({
      period: fromOrdinal(n),
      days: Math.min(days, monthCap(fromOrdinal(n))),
      employers: [...employers],
    }));
}

function declaredDuring(jobs: readonly DeclaredJob[], from: YearMonth, to: YearMonth): string[] {
  const names = jobs
    .filter((j) => compare(j.from, to) <= 0 && compare(j.to, from) >= 0)
    .map((j) => j.employer);
  return [...new Set(names)];
}

const ISSUE_SEVERITY: Record<PaymentIssue, Severity> = {
  "employer-debt": "high",
  "unregistered-job": "high",
  "other-fund": "high",
  unexplained: "high",
  "applied-elsewhere": "medium",
  "self-employed-late": "medium",
  subsidy: "medium",
  "in-process": "low",
};

/** Months an employer reported that count for less than what was reported. */
function findUnpaid(
  contributions: readonly Contribution[],
  months: readonly MonthSummary[],
): Extract<Finding, { kind: "unpaid" }>[] {
  const counted = new Map(months.map((m) => [ordinal(m.period), m.days]));
  const out: Extract<Finding, { kind: "unpaid" }>[] = [];
  const seen = new Set<number>();
  const rows = contributions
    .filter((c) => (c.reportedDays ?? 0) > c.days)
    .sort((a, b) => a.employer.localeCompare(b.employer) || compare(a.period, b.period));
  for (const c of rows) {
    const n = ordinal(c.period);
    const days = Math.min(c.reportedDays ?? 0, DAYS_PER_MONTH);
    const missing = days - (counted.get(n) ?? 0);
    // Another row already covers the month, or another employer's claim does.
    if (missing <= 0 || seen.has(n)) continue;
    seen.add(n);
    const issue = c.issue ?? "unexplained";
    const last = out.at(-1);
    if (last?.employer === c.employer && last.issue === issue && ordinal(last.to) === n - 1) {
      out[out.length - 1] = {
        ...last,
        to: c.period,
        months: last.months + 1,
        days: [...last.days, days],
        weeksAtStake: last.weeksAtStake + weeks(missing),
      };
      continue;
    }
    out.push({
      kind: "unpaid",
      severity: ISSUE_SEVERITY[issue],
      employer: c.employer,
      issue,
      ...(c.note ? { note: c.note } : {}),
      from: c.period,
      to: c.period,
      months: 1,
      days: [days],
      weeksAtStake: weeks(missing),
    });
  }
  return out;
}

function findGaps(
  months: readonly MonthSummary[],
  jobs: readonly DeclaredJob[],
  explained: ReadonlySet<number>,
): Finding[] {
  const counted = new Set(months.filter((m) => m.days > 0).map((m) => ordinal(m.period)));
  if (counted.size === 0) return [];
  const first = Math.min(...counted);
  const last = Math.max(...counted);
  const gaps: Finding[] = [];
  let start: number | null = null;
  for (let n = first; n <= last + 1; n++) {
    const empty = n <= last && !counted.has(n) && !explained.has(n);
    if (empty && start === null) start = n;
    if (!empty && start !== null) {
      const from = fromOrdinal(start);
      const to = fromOrdinal(n - 1);
      const count = n - start;
      const declaredEmployers = declaredDuring(jobs, from, to);
      gaps.push({
        kind: "gap",
        severity: declaredEmployers.length > 0 ? "high" : "medium",
        from,
        to,
        months: count,
        weeksAtStake: weeks(count * DAYS_PER_MONTH),
        declaredEmployers,
      });
      start = null;
    }
  }
  return gaps;
}

function findPartialMonths(
  months: readonly MonthSummary[],
  explained: ReadonlySet<number>,
): Finding[] {
  const counted = months.filter((m) => m.days > 0);
  const edges = new Set([counted.at(0), counted.at(-1)].map((m) => (m ? ordinal(m.period) : NaN)));
  return counted
    .filter(
      (m) =>
        m.days < Math.min(DAYS_PER_MONTH, m.period.year < 1995 ? daysInMonth(m.period) : 31) &&
        !edges.has(ordinal(m.period)) &&
        !explained.has(ordinal(m.period)),
    )
    .map((m) => ({
      kind: "partial-month",
      severity: "low",
      period: m.period,
      days: m.days,
      weeksAtStake: weeks(DAYS_PER_MONTH - m.days),
    }));
}

function findSimultaneous(contributions: readonly Contribution[]): Finding[] {
  const byMonth = new Map<number, Contribution[]>();
  for (const c of contributions) {
    if (c.days === 0) continue;
    const n = ordinal(c.period);
    byMonth.set(n, [...(byMonth.get(n) ?? []), c]);
  }
  const out: Finding[] = [];
  for (const [n, rows] of [...byMonth.entries()].sort(([a], [b]) => a - b)) {
    const employers = [...new Set(rows.map((r) => r.employer))];
    const reportedDays = rows.reduce((sum, r) => sum + r.days, 0);
    if (employers.length > 1 && reportedDays > DAYS_PER_MONTH) {
      out.push({
        kind: "simultaneous",
        severity: "low",
        period: fromOrdinal(n),
        employers,
        reportedDays,
      });
    }
  }
  return out;
}

function findMissingEmployers(
  contributions: readonly Contribution[],
  jobs: readonly DeclaredJob[],
): Finding[] {
  const out: Finding[] = [];
  for (const job of jobs) {
    if (compare(job.from, job.to) > 0) {
      throw new RangeError(`declared job "${job.employer}" ends before it starts`);
    }
    const name = normalizeName(job.employer);
    const reported = new Set(
      contributions
        .filter(
          (c) => (c.reportedDays ?? c.days) > 0 && sameEmployer(name, normalizeName(c.employer)),
        )
        .map((c) => ordinal(c.period)),
    );
    let start: number | null = null;
    const end = ordinal(job.to);
    for (let n = ordinal(job.from); n <= end + 1; n++) {
      const missing = n <= end && !reported.has(n);
      if (missing && start === null) start = n;
      if (!missing && start !== null) {
        out.push({
          kind: "missing-employer",
          severity: "high",
          employer: job.employer,
          from: fromOrdinal(start),
          to: fromOrdinal(n - 1),
          months: n - start,
        });
        start = null;
      }
    }
  }
  return out;
}

function findingStart(f: Finding): YearMonth {
  return "period" in f ? f.period : f.from;
}

/**
 * Analyze a pension history.
 *
 * Pure and deterministic: the same rows always give the same report, which is what
 * makes it testable and safe to run entirely in the browser.
 */
export function analyze(
  contributions: readonly Contribution[],
  options: AnalyzeOptions = {},
): Report {
  const jobs = options.declaredJobs ?? [];
  const months = summarize(contributions);
  const counted = months.filter((m) => m.days > 0);
  const unpaid = findUnpaid(contributions, months);
  const explained = new Set(unpaid.flatMap((f) => monthsOf(f).map(ordinal)));
  const findings = [
    ...unpaid,
    ...findGaps(months, jobs, explained),
    ...findMissingEmployers(contributions, jobs),
    ...findPartialMonths(months, explained),
    ...findSimultaneous(contributions),
  ].sort(
    (a, b) =>
      SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] ||
      compare(findingStart(a), findingStart(b)),
  );
  return {
    totalWeeks: weeks(months.reduce((sum, m) => sum + m.days, 0)),
    first: counted.at(0)?.period ?? null,
    last: counted.at(-1)?.period ?? null,
    months,
    findings,
  };
}

/** Months covered by a finding, inclusive. */
export function monthsOf(f: Finding): YearMonth[] {
  return "period" in f ? [f.period] : range(f.from, f.to);
}
