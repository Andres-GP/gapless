import { describe, expect, it } from "vitest";
import { analyze, range, withRecovered, ym, type Contribution } from "../src/index.js";

const paid = (from: [number, number], to: [number, number], employer = "ACME"): Contribution[] =>
  range(ym(...from), ym(...to)).map((period) => ({ employer, period, days: 30 }));
const unpaid = (month: number, extra: Partial<Contribution> = {}): Contribution => ({
  employer: "ACME",
  period: ym(2020, month),
  days: 0,
  reportedDays: 30,
  issue: "employer-debt",
  note: "Su empleador presenta deuda por no pago",
  ...extra,
});

describe("months reported and not counted", () => {
  const rows = [...paid([2020, 1], [2020, 3]), unpaid(4), unpaid(5), ...paid([2020, 6], [2020, 8])];

  it("groups them by cause and does not call them a gap too", () => {
    const { findings } = analyze(rows);
    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({
      kind: "unpaid",
      severity: "high",
      issue: "employer-debt",
      from: ym(2020, 4),
      to: ym(2020, 5),
      months: 2,
      days: [30, 30],
    });
    expect(findings[0]).toHaveProperty("weeksAtStake", expect.closeTo(60 / 7));
  });

  it("starts another finding when the cause changes", () => {
    const { findings } = analyze([
      ...paid([2020, 1], [2020, 3]),
      unpaid(4),
      unpaid(5, { issue: "other-fund" }),
    ]);
    expect(findings.map((f) => f.kind === "unpaid" && f.issue)).toEqual([
      "employer-debt",
      "other-fund",
    ]);
  });

  it("ignores months another job already covers, and counts only the days left", () => {
    expect(analyze([...rows, ...paid([2020, 4], [2020, 5], "OTRA")]).findings).toHaveLength(0);
    const half = { employer: "OTRA", period: ym(2020, 4), days: 10 };
    const f = analyze([...paid([2020, 1], [2020, 3]), unpaid(4), half]).findings[0];
    expect(f).toHaveProperty("weeksAtStake", expect.closeTo(20 / 7));
  });

  it("does not claim the same month for two employers", () => {
    const both = analyze([...rows, unpaid(4, { employer: "OTRA" })]);
    expect(both.findings.filter((f) => f.kind === "unpaid")).toHaveLength(1);
  });

  it("has no known cause when the record gives none", () => {
    const row: Contribution = { employer: "ACME", period: ym(2020, 4), days: 10, reportedDays: 25 };
    const report = analyze([...paid([2020, 1], [2020, 3]), row, ...paid([2020, 5], [2020, 6])]);
    expect(report.findings).toEqual([
      expect.objectContaining({ kind: "unpaid", issue: "unexplained" }),
    ]);
    // It recovers the days reported, not a full month.
    expect(withRecovered(report.months, report.findings)[3]?.days).toBe(25);
  });

  it("does not say a declared job is missing when it was reported", () => {
    const { findings } = analyze(rows, {
      declaredJobs: [{ employer: "Acme", from: ym(2020, 1), to: ym(2020, 8) }],
    });
    expect(findings.map((f) => f.kind)).toEqual(["unpaid"]);
  });
});

describe("months before 1995", () => {
  it("count calendar days, and a whole February is not a short month", () => {
    const days = [31, 28, 31];
    const report = analyze(
      days.map((d, i) => ({ employer: "ACME", period: ym(1990, i + 1), days: d })),
    );
    expect(report.totalWeeks).toBeCloseTo(90 / 7);
    expect(report.findings).toHaveLength(0);
    expect(() => analyze([{ employer: "ACME", period: ym(1996, 1), days: 31 }])).toThrow(
      /0 and 30/,
    );
  });
});
