import { analyze } from "@gapless/core";
import { describe, expect, it } from "vitest";
import { buildGrid } from "@/lib/grid";
import { describe as describeFinding, span, weeksLabel } from "@/lib/format";
import { SAMPLE_CONTRIBUTIONS, SAMPLE_DECLARED } from "@/lib/sample";
import { AssistRequest, ExtractRequest, fromWire, toWire } from "@/lib/wire";

describe("wire format", () => {
  it("round-trips contributions", () => {
    for (const c of SAMPLE_CONTRIBUTIONS.slice(0, 5)) {
      expect(fromWire(toWire(c))).toEqual(c);
    }
    expect(toWire({ employer: "X", period: { year: 2020, month: 1 }, days: 3 })).toEqual({
      employer: "X",
      period: "2020-01",
      days: 3,
    });
  });

  it("validates requests and enforces limits", () => {
    expect(ExtractRequest.safeParse({ text: "short" }).success).toBe(false);
    expect(ExtractRequest.safeParse({ text: "x".repeat(200_000) }).success).toBe(false);
    const contributions = SAMPLE_CONTRIBUTIONS.map(toWire);
    expect(AssistRequest.safeParse({ contributions, question: "¿Qué me falta?" }).success).toBe(
      true,
    );
    expect(AssistRequest.safeParse({ contributions, question: " " }).success).toBe(false);
    expect(
      AssistRequest.safeParse({
        contributions: [{ ...contributions[0], period: "2020-13" }],
        question: "hola",
      }).success,
    ).toBe(false);
  });
});

describe("sample and timeline", () => {
  const report = analyze(SAMPLE_CONTRIBUTIONS, { declaredJobs: SAMPLE_DECLARED });

  it("plants every kind of finding", () => {
    const kinds = new Set(report.findings.map((f) => f.kind));
    expect(kinds).toEqual(
      new Set(["unpaid", "gap", "partial-month", "simultaneous", "missing-employer"]),
    );
    expect(report.findings[0]?.severity).toBe("high");
  });

  it("lays out one row per year with a state per month", () => {
    const grid = buildGrid(report);
    expect(grid).toHaveLength(2024 - 2009 + 1);
    const cell = (id: string) => grid.flat().find((c) => c.id === id);
    expect(cell("2011-04")?.state).toBe("gap");
    expect(cell("2012-11")?.state).toBe("partial");
    expect(cell("2016-02")?.state).toBe("over");
    expect(cell("2014-05")?.state).toBe("full");
    expect(cell("2009-01")?.state).toBe("none");
    expect(cell("2018-03")?.finding).not.toBeNull();
    expect(buildGrid(analyze([]))).toEqual([]);
  });

  it("describes findings in plain Spanish", () => {
    for (const f of report.findings) expect(describeFinding(f).title.length).toBeGreaterThan(5);
    expect(span({ year: 2020, month: 1 }, { year: 2020, month: 1 })).toBe("ene 2020");
    expect(weeksLabel(4.2857)).toBe("4,29");
  });
});
