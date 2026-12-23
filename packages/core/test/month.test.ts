import { describe, expect, it } from "vitest";
import { EVIDENCE, correctionForm, key, range, ym } from "../src/index.js";

describe("months", () => {
  it("builds inclusive ranges across years", () => {
    expect(range(ym(2019, 11), ym(2020, 2)).map(key)).toEqual([
      "2019-11",
      "2019-12",
      "2020-01",
      "2020-02",
    ]);
  });

  it.each([
    [2020, 0],
    [2020, 13],
    [2020.5, 1],
  ])("rejects %s-%s", (year, month) => {
    expect(() => ym(year, month)).toThrow(RangeError);
  });
});

describe("correctionForm", () => {
  it("uses form 2 for the ISS era and form 3 from 1995", () => {
    expect(correctionForm(ym(1994, 12))).toBe("formulario-2");
    expect(correctionForm(ym(1995, 1))).toBe("formulario-3");
  });

  it("lists the usual evidence", () => {
    expect(EVIDENCE.length).toBeGreaterThan(3);
  });
});
