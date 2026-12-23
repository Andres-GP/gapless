import { describe, expect, it } from "vitest";
import { redact, restore } from "../src/index.js";

describe("redact", () => {
  const doc = `AFILIADO: MARÍA PÉREZ GÓMEZ  C.C. 1.020.345.678
Correo maria.perez@example.com  Celular 310 555 1234
2019-03  ACME S.A.S.  NIT 900123456  30 días  IBC $1.300.000`;

  it("removes ID numbers, e-mails, phones, amounts and known values", () => {
    const { text } = redact(doc, { known: ["María Pérez Gómez"] });
    for (const secret of [
      "1.020.345.678",
      "maria.perez@example.com",
      "310 555 1234",
      "1.300.000",
      "MARÍA PÉREZ GÓMEZ",
    ]) {
      expect(text).not.toContain(secret);
    }
    expect(text).toContain("ACME S.A.S.");
    expect(text).toContain("NIT 900123456");
    expect(text).toContain("2019-03");
    expect(text).toContain("30 días");
  });

  it("restores the original values locally", () => {
    const { text, vault } = redact(doc, { known: ["María Pérez Gómez"] });
    expect(restore(text, vault)).toBe(doc);
  });

  it("can keep amounts and ignores too-short known values", () => {
    const { text } = redact("IBC $1.300.000 de Al", { amounts: false, known: ["Al", " "] });
    expect(text).toBe("IBC $1.300.000 de Al");
  });

  it("numbers the tokens per kind", () => {
    const { text } = redact("a@b.co y c@d.co");
    expect(text).toBe("[CORREO_1] y [CORREO_2]");
  });
});
