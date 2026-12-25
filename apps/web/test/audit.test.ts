import { analyze, range, ym } from "@gapless/core";
import { describe, expect, it } from "vitest";
import { describe as explain } from "@/lib/format";
import { buildGrid } from "@/lib/grid";
import { parseRecord } from "@/lib/parse";

describe("text without column marks", () => {
  const doc = (total: string) => `NIT  EMPLEADOR  PERIODO  DIAS
900123456-1  COMERCIALIZADORA ANDINA  2019-01  30  1.300.000
900123456-1\tCOMERCIALIZADORA ANDINA\t201902\t30
INDEPENDIENTE  2019-03  15
Total semanas cotizadas: ${total}`;

  it("is trusted only when it adds up to the stated total", () => {
    const r = parseRecord(doc("10,71."));
    expect(r.contributions).toHaveLength(3);
    expect(r.contributions[0]).toMatchObject({
      employer: "COMERCIALIZADORA ANDINA",
      employerId: "900123456",
    });
    expect(r.matchesTotal).toBe(true);
    expect(parseRecord(doc("99,00")).contributions).toHaveLength(0);
  });

  it("does not read a column of weeks as days", () => {
    expect(parseRecord("900123456 | ACME | 2019-01 | 4,29 |").contributions).toHaveLength(0);
  });
});

describe("declared job in a month someone else paid", () => {
  const rows = range(ym(2020, 1), ym(2020, 3)).map((period) => ({
    employer: "ACME",
    period,
    days: 30,
  }));
  const report = analyze(rows, {
    declaredJobs: [{ employer: "Otra", from: ym(2020, 2), to: ym(2020, 2) }],
  });

  it("is not drawn as a month without contributions", () => {
    expect(buildGrid(report)[0]?.[1]).toMatchObject({ state: "full", days: 30, finding: 0 });
  });

  it("is described in singular", () => {
    const f = report.findings[0];
    expect(f && explain(f).detail).toContain("en ese mes no hay");
  });
});
