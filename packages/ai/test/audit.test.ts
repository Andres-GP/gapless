import { describe, expect, it } from "vitest";
import { numbersIn, redact, ungroundedNumbers } from "../src/index.js";

describe("number guardrail", () => {
  it("reads thousands the way Colombians write them", () => {
    const grounded = numbersIn({ total_weeks: 1324.29 });
    expect(ungroundedNumbers("Tienes 1.324,29 semanas, unas 1.324", grounded)).toEqual([]);
    expect(ungroundedNumbers("Tienes 1.424,29 semanas", grounded)).toEqual(["1.424,29"]);
  });
});

describe("redaction", () => {
  it("never swallows the next line or column after an ID number", () => {
    const { text } = redact("Identificación: 52123456\n900123456 | ACME | 2009-02 | 30");
    expect(text).toContain("\n900123456 | ACME | 2009-02 | 30");
    expect(redact("C.C. 52.123.456  2009-02").text).toBe("C.C. [DOCUMENTO_1]  2009-02");
  });

  it("finds a known name with other spacing or accents", () => {
    const { text } = redact("AFILIADO: MARIA  PEREZ GOMEZ", { known: ["María Pérez Gómez"] });
    expect(text).toBe("AFILIADO: [PERSONAL_1]");
  });
});
