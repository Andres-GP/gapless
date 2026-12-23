import { describe, expect, it } from "vitest";
import { parseRecord } from "@/lib/parse";

const doc = `REPORTE DE SEMANAS COTIZADAS
Afiliado: [PERSONAL_1]
NIT        | EMPLEADOR              | PERIODO | DIAS | IBC
900123456 | COMERCIALIZADORA ANDINA | 2019-01 | 30 | [MONTO_1]
900123456 | COMERCIALIZADORA ANDINA | 201902 | 30 | [MONTO_2]
 | INDEPENDIENTE | 2019-03 | 15 | [MONTO_3]
TOTAL SEMANAS COTIZADAS: 10,71`;

describe("parseRecord", () => {
  it("reads table rows and checks them against the stated total", () => {
    const r = parseRecord(doc);
    expect(r.contributions).toHaveLength(3);
    expect(r.contributions[0]).toMatchObject({
      employer: "COMERCIALIZADORA ANDINA",
      employerId: "900123456",
      days: 30,
    });
    expect(r.contributions[2]).not.toHaveProperty("employerId");
    expect(r.statedWeeks).toBeCloseTo(10.71);
    expect(r.matchesTotal).toBe(true);
  });

  it("flags a mismatch and handles documents without a total", () => {
    expect(parseRecord(doc.replace("10,71", "1.234,50")).matchesTotal).toBe(false);
    const none = parseRecord("x | ACME | 2020-01 | 31 |\nnothing here");
    expect(none.contributions).toHaveLength(0);
    expect(none.matchesTotal).toBeNull();
    expect(parseRecord("TOTAL SEMANAS: 12.5").statedWeeks).toBe(12.5);
  });
});
