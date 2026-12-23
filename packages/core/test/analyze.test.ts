import { describe, expect, it } from "vitest";
import { analyze, monthsOf, range, ym, type Contribution, type YearMonth } from "../src/index.js";

function job(employer: string, from: YearMonth, to: YearMonth, days = 30): Contribution[] {
  return range(from, to).map((period) => ({ employer, period, days }));
}

describe("analyze", () => {
  it("counts 30-day months as 30/7 weeks each", () => {
    const report = analyze(job("ACME SAS", ym(2020, 1), ym(2020, 12)));
    expect(report.totalWeeks).toBeCloseTo((12 * 30) / 7, 10);
    expect(report.first).toEqual(ym(2020, 1));
    expect(report.last).toEqual(ym(2020, 12));
    expect(report.findings).toEqual([]);
  });

  it("handles an empty history", () => {
    const report = analyze([]);
    expect(report).toMatchObject({ totalWeeks: 0, first: null, last: null, findings: [] });
  });

  it("finds a gap between two jobs", () => {
    const report = analyze([
      ...job("ACME SAS", ym(2019, 1), ym(2019, 6)),
      ...job("Globex", ym(2019, 10), ym(2019, 12)),
    ]);
    expect(report.findings).toEqual([
      {
        kind: "gap",
        severity: "medium",
        from: ym(2019, 7),
        to: ym(2019, 9),
        months: 3,
        weeksAtStake: (3 * 30) / 7,
        declaredEmployers: [],
      },
    ]);
  });

  it("treats zero-day rows as gaps", () => {
    const rows = job("ACME", ym(2021, 1), ym(2021, 3)).map((r, i) =>
      i === 1 ? { ...r, days: 0 } : r,
    );
    const [gap] = analyze(rows).findings;
    expect(gap).toMatchObject({ kind: "gap", from: ym(2021, 2), to: ym(2021, 2) });
  });

  it("raises a gap to high severity when a declared job covers it", () => {
    const report = analyze(
      [...job("ACME", ym(2018, 1), ym(2018, 3)), ...job("ACME", ym(2018, 8), ym(2018, 12))],
      { declaredJobs: [{ employer: "ACME", from: ym(2018, 1), to: ym(2018, 12) }] },
    );
    const gap = report.findings.find((f) => f.kind === "gap");
    expect(gap).toMatchObject({ severity: "high", declaredEmployers: ["ACME"] });
  });

  it("counts simultaneous jobs once and flags them", () => {
    const report = analyze([
      ...job("ACME", ym(2022, 1), ym(2022, 1)),
      ...job("Globex", ym(2022, 1), ym(2022, 1)),
    ]);
    expect(report.totalWeeks).toBeCloseTo(30 / 7, 10);
    expect(report.findings).toEqual([
      {
        kind: "simultaneous",
        severity: "low",
        period: ym(2022, 1),
        employers: ["ACME", "Globex"],
        reportedDays: 60,
      },
    ]);
  });

  it("adds two half months from different employers to a full month", () => {
    const report = analyze([
      { employer: "ACME", period: ym(2022, 5), days: 15 },
      { employer: "Globex", period: ym(2022, 5), days: 15 },
    ]);
    expect(report.months[0]?.days).toBe(30);
    expect(report.findings).toEqual([]);
  });

  it("flags short months in the middle but not at the edges", () => {
    const rows = [
      { employer: "ACME", period: ym(2023, 1), days: 10 },
      { employer: "ACME", period: ym(2023, 2), days: 20 },
      { employer: "ACME", period: ym(2023, 3), days: 12 },
    ];
    expect(analyze(rows).findings).toEqual([
      {
        kind: "partial-month",
        severity: "low",
        period: ym(2023, 2),
        days: 20,
        weeksAtStake: 10 / 7,
      },
    ]);
  });

  it("finds declared employers missing from the record, ignoring legal suffixes and accents", () => {
    const report = analyze(job("Compañía Andina S.A.S.", ym(2015, 1), ym(2015, 4)), {
      declaredJobs: [{ employer: "compania andina", from: ym(2015, 1), to: ym(2015, 8) }],
    });
    expect(report.findings).toEqual([
      {
        kind: "missing-employer",
        severity: "high",
        employer: "compania andina",
        from: ym(2015, 5),
        to: ym(2015, 8),
        months: 4,
      },
    ]);
  });

  it("sorts findings by severity, then by date", () => {
    const report = analyze(
      [
        { employer: "A", period: ym(2010, 1), days: 30 },
        { employer: "A", period: ym(2010, 2), days: 10 },
        { employer: "A", period: ym(2010, 3), days: 30 },
        { employer: "A", period: ym(2010, 6), days: 30 },
      ],
      { declaredJobs: [{ employer: "B", from: ym(2010, 1), to: ym(2010, 1) }] },
    );
    expect(report.findings.map((f) => `${f.severity}:${f.kind}`)).toEqual([
      "high:missing-employer",
      "medium:gap",
      "low:partial-month",
    ]);
  });

  it.each([-1, 31, Number.NaN])("rejects %s days", (days) => {
    expect(() => analyze([{ employer: "A", period: ym(2020, 1), days }])).toThrow(RangeError);
  });

  it("rejects declared jobs that end before they start", () => {
    expect(() =>
      analyze([], { declaredJobs: [{ employer: "A", from: ym(2020, 5), to: ym(2020, 1) }] }),
    ).toThrow(/ends before it starts/);
  });

  it("lists the months a finding covers", () => {
    const [gap] = analyze([
      ...job("A", ym(2020, 1), ym(2020, 1)),
      ...job("A", ym(2020, 4), ym(2020, 4)),
    ]).findings;
    expect(gap && monthsOf(gap)).toEqual([ym(2020, 2), ym(2020, 3)]);
    expect(
      monthsOf({
        kind: "partial-month",
        severity: "low",
        period: ym(2020, 2),
        days: 1,
        weeksAtStake: 1,
      }),
    ).toEqual([ym(2020, 2)]);
  });
});
