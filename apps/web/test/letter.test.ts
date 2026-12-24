import { describe, expect, it } from "vitest";
import {
  EMPTY_DATA,
  crc32,
  fillLetter,
  letterDocx,
  letterPdf,
  longDate,
  missingFields,
  unfillLetter,
} from "../lib/letter";

const template = [
  "[CIUDAD], [FECHA]",
  "Señores de [ENTIDAD]",
  "Yo, [NOMBRE], con cédula [CEDULA].",
  "Correo: [CORREO]",
].join("\n");
const data = { ...EMPTY_DATA, city: "Cali", name: "Ana María Pérez", id: "1020304050" };
const date = "24 de diciembre de 2026";

describe("letter placeholders", () => {
  it("fills what was typed and keeps the rest as placeholders", () => {
    const out = fillLetter(template, data, date);
    expect(out).toContain("Cali, 24 de diciembre de 2026");
    expect(out).toContain("Señores de COLPENSIONES");
    expect(out).toContain("Yo, Ana María Pérez, con cédula 1020304050.");
    expect(out).toContain("Correo: [CORREO]");
    expect(missingFields(out)).toEqual(["CORREO"]);
  });

  it("round-trips edits so later field changes still apply", () => {
    const edited = `${fillLetter(template, data, date)}\nGracias, Ana María Pérez.`;
    const draft = unfillLetter(edited, data, date);
    expect(draft).toContain("Gracias, [NOMBRE].");
    expect(fillLetter(draft, { ...data, name: "Ana M. Pérez" }, date)).toContain(
      "Gracias, Ana M. Pérez.",
    );
  });

  it("only swaps whole words back", () => {
    const d = { ...EMPTY_DATA, city: "Cali" };
    expect(unfillLetter("Calidad en Cali.", d, date)).toBe("Calidad en [CIUDAD].");
  });

  it("writes dates in Spanish", () => {
    expect(longDate(new Date(2026, 11, 24))).toBe(date);
  });
});

describe("letter files", () => {
  it("computes the standard crc32", () => {
    expect(crc32(new TextEncoder().encode("hello"))).toBe(0x3610a686);
  });

  it("builds a docx zip with the text escaped", () => {
    const bytes = letterDocx("Señores de A & B <S.A.>");
    expect([...bytes.slice(0, 4)]).toEqual([0x50, 0x4b, 0x03, 0x04]);
    const text = new TextDecoder().decode(bytes);
    expect(text).toContain("word/document.xml");
    expect(text).toContain("Señores de A &amp; B &lt;S.A.&gt;");
  });

  it("builds a pdf with accents in WinAnsi and wraps long lines", () => {
    const text = new TextDecoder().decode(letterPdf(`Señores (¿sí?) ${"palabra ".repeat(40)}`));
    expect(text.startsWith("%PDF-1.4")).toBe(true);
    expect(text).toContain("Se\\361ores \\(\\277s\\355?\\)");
    expect(text.match(/Tj T\*/g)?.length).toBeGreaterThan(1);
    expect(text.trimEnd().endsWith("%%EOF")).toBe(true);
  });
});
