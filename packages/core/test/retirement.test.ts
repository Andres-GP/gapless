import { describe, expect, it } from "vitest";
import {
  analyze,
  calendarWeeks,
  projectRetirement,
  range,
  requiredWeeks,
  withRecovered,
  ym,
  type YearMonth,
} from "../src/index.js";

const NOW = ym(2026, 12);
const history = (from: YearMonth, to: YearMonth, skip: (m: YearMonth) => boolean = () => false) =>
  range(from, to)
    .filter((m) => !skip(m))
    .map((period) => ({ employer: "ACME", period, days: 30 }));
const months = (from: YearMonth, to: YearMonth) => analyze(history(from, to)).months;

describe("requiredWeeks", () => {
  it("follows the yearly schedule for women in Colpensiones", () => {
    const at = (y: number) => requiredWeeks("female", "public", y);
    expect([2025, 2026, 2027, 2028, 2035, 2036, 2050].map(at)).toEqual([
      1300, 1250, 1225, 1200, 1025, 1000, 1000,
    ]);
  });

  it("follows the yearly schedule for women in private funds", () => {
    const at = (y: number) => requiredWeeks("female", "private", y);
    expect([2025, 2026, 2027, 2034, 2035, 2050].map(at)).toEqual([
      1150, 1135, 1120, 1015, 1000, 1000,
    ]);
  });

  it("does not change for men", () => {
    expect(requiredWeeks("male", "public", 2040)).toBe(1300);
    expect(requiredWeeks("male", "private", 2040)).toBe(1150);
  });
});

describe("projectRetirement", () => {
  it("says when both requirements are already met", () => {
    const r = projectRetirement(
      months(ym(1990, 1), ym(2020, 12)),
      { sex: "male", birth: ym(1960, 1), system: "public" },
      NOW,
    );
    expect(r).toMatchObject({ date: NOW, missingWeeks: 0, limitedBy: "none" });
  });

  it("waits for the age when the weeks are there", () => {
    const r = projectRetirement(
      months(ym(1990, 1), ym(2020, 12)),
      { sex: "male", birth: ym(1970, 5), system: "public" },
      NOW,
    );
    expect(r).toMatchObject({ date: ym(2032, 5), missingWeeks: 0, limitedBy: "age" });
  });

  it("counts the months left when the weeks are short", () => {
    // 1,300 weeks are 9,100 days: 304 months. 240 are paid, so 64 are left.
    const r = projectRetirement(
      months(ym(2000, 1), ym(2019, 12)),
      { sex: "male", birth: ym(1960, 1), system: "public" },
      NOW,
    );
    expect(r).toMatchObject({ date: ym(2032, 4), requiredWeeks: 1300, limitedBy: "weeks" });
    expect(r.missingWeeks).toBeCloseTo(1300 - 7200 / 7);
  });

  it("uses the weeks asked for in the year a woman retires", () => {
    const r = projectRetirement(
      months(ym(2005, 1), ym(2024, 12)),
      { sex: "female", birth: ym(1970, 1), system: "public" },
      NOW,
    );
    // 7,200 days + 30 a month: 1,200 weeks (8,400 days) would take 40 months, but in 2029 it is 1,175.
    expect(r).toMatchObject({ date: ym(2029, 11), requiredWeeks: 1175 });
  });

  it("keeps the private fund rules only for those in the transition", () => {
    const profile = { sex: "male", birth: ym(1960, 1), system: "private" } as const;
    const inside = projectRetirement(months(ym(2000, 1), ym(2019, 12)), profile, NOW);
    expect(inside).toMatchObject({ keepsOldRules: true, requiredWeeks: 1150 });
    const outside = projectRetirement(months(ym(2010, 1), ym(2019, 12)), profile, NOW);
    expect(outside).toMatchObject({ keepsOldRules: false, requiredWeeks: 1300 });
  });

  it("freezes the transition weeks once the reform has started", () => {
    const profile = { sex: "male", birth: ym(1980, 1), system: "private" } as const;
    // 210 months are exactly 900 weeks, up to March 2027.
    const exact = months(ym(2009, 10), ym(2030, 1));
    expect(projectRetirement(exact, profile, ym(2030, 1))).toMatchObject({
      weeksAtReform: 900,
      keepsOldRules: true,
    });
    const late = months(ym(2009, 11), ym(2030, 1));
    expect(projectRetirement(late, profile, ym(2030, 1)).keepsOldRules).toBe(false);
  });
});

describe("calendarWeeks", () => {
  it("counts 365 or 366 days a year, and short months as they are", () => {
    expect(calendarWeeks(months(ym(2023, 1), ym(2023, 12)))).toBeCloseTo(365 / 7);
    expect(calendarWeeks(months(ym(2024, 1), ym(2024, 12)))).toBeCloseTo(366 / 7);
    const short = analyze([{ employer: "ACME", period: ym(2023, 1), days: 12 }]).months;
    expect(calendarWeeks(short)).toBeCloseTo(12 / 7);
  });
});

describe("withRecovered", () => {
  it("fills each month once, and brings the date forward by the months recovered", () => {
    const rows = history(ym(2000, 1), ym(2019, 12), (m) => m.year === 2010);
    const report = analyze(rows, {
      declaredJobs: [{ employer: "ACME", from: ym(2010, 1), to: ym(2010, 12) }],
    });
    // The same hole is both a gap and a missing employer.
    expect(report.findings).toHaveLength(2);
    const fixed = withRecovered(report.months, report.findings);
    expect(fixed).toHaveLength(240);

    const profile = { sex: "male", birth: ym(1960, 1), system: "public" } as const;
    expect(projectRetirement(report.months, profile, NOW).date).toEqual(ym(2033, 4));
    expect(projectRetirement(fixed, profile, NOW).date).toEqual(ym(2032, 4));
  });

  it("tops up short months and leaves simultaneous jobs alone", () => {
    const rows = history(ym(2020, 1), ym(2020, 5)).map((r) =>
      r.period.month === 3 ? { ...r, days: 10 } : r,
    );
    const report = analyze([...rows, { employer: "OTRA", period: ym(2020, 2), days: 30 }]);
    const fixed = withRecovered(report.months, report.findings);
    expect(fixed.map((m) => m.days)).toEqual([30, 30, 30, 30, 30]);
  });
});
