import { describe, expect, it } from "vitest";
import { analyze, correctionForms, range, ym } from "../src/index.js";

const rows = range(ym(2020, 1), ym(2020, 12)).map((period) => ({
  employer: "COMERCIALIZADORA ANDINA S.A.S.",
  period,
  days: 30,
}));
const missing = (employer: string) =>
  analyze(rows, { declaredJobs: [{ employer, from: ym(2020, 1), to: ym(2020, 12) }] }).findings;

describe("declared employers", () => {
  it("matches the short name people type with the printed one", () => {
    expect(missing("Andina")).toHaveLength(0);
    expect(missing("comercializadora andina")).toHaveLength(0);
  });

  it("still flags a job that is not there", () => {
    expect(missing("Constructora Andina")).toHaveLength(1);
    expect(missing("Andi")).toHaveLength(1);
    expect(missing("S.A.S.")).toHaveLength(1);
  });
});

describe("correctionForms", () => {
  it("asks for both forms when a gap crosses January 1995", () => {
    expect(correctionForms(ym(1994, 11), ym(1995, 3))).toEqual(["formulario-2", "formulario-3"]);
    expect(correctionForms(ym(2010, 1), ym(2010, 3))).toEqual(["formulario-3"]);
  });
});
