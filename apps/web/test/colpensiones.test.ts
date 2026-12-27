import { analyze, ym } from "@gapless/core";
import { describe, expect, it } from "vitest";
import { parseColpensiones, readObservation } from "@/lib/colpensiones";
import { parseRecord } from "@/lib/parse";
import { itemsToLines } from "@/lib/pdf";

// Made-up people and companies, in the layout Colpensiones prints.
const TITLE = "REPORTE DE SEMANAS COTIZADAS EN PENSIONES";
const month = (period: string, reported: number, paid: number, note: string, nov = "") =>
  `900123456  ACME S.A.S.  NO  ${period}  05/02/2019  84F20000123456  $ 900.000  $ 144.000  $ 0  ${nov}  ${String(reported)}  ${String(paid)}  ${note}`;
const doc = (rows: string[], total: string) =>
  [
    TITLE,
    "[1]Identificación  [2]Nombre o Razón Social  [3]Desde  [4]Hasta  [5]Último Salario  [6]Semanas",
    "900123456  ACME S.A.S.  01/01/2019  30/04/2019  $900.000  12,86  0,00  0,00  12,86",
    "[10] TOTAL SEMANAS COTIZADAS:",
    total,
    'RIESGO(INCLUIDAS EN EL CAMPO 10 * "TOTAL',
    'SEMANAS COTIZADAS"):',
    "0,00",
    "DETALLE DE PAGOS EFECTUADOS A PARTIR DE 1995",
    ...rows,
  ].join("\n");

describe("Colpensiones report", () => {
  it("reads one row per month and says why a month did not count", () => {
    const r = parseRecord(
      doc(
        [
          month("201901", 30, 30, "Pago aplicado al periodo declarado"),
          month("201902", 30, 0, "Su empleador presenta deuda por no pago"),
          month("201903", 30, 30, "Pago aplicado al periodo declarado", "R"),
          // Nothing was paid, so there is no date or reference.
          "900123456  ACME S.A.S.  SI  201904  $ 900.000  $ 0  $ 144.000  30  30",
        ],
        "12,86",
      ),
    );
    expect(r).toMatchObject({ statedWeeks: 12.86, matchesTotal: true });
    expect(r.contributions).toHaveLength(4);
    expect(r.contributions[0]).toEqual({
      employer: "ACME S.A.S.",
      employerId: "900123456",
      period: ym(2019, 1),
      days: 30,
      source: "colpensiones",
    });
    expect(r.contributions[1]).toMatchObject({
      days: 0,
      reportedDays: 30,
      issue: "employer-debt",
      note: "Su empleador presenta deuda por no pago",
    });
  });

  it("flags rows that do not add up to the printed total", () => {
    const rows = [month("201901", 30, 30, "Pago aplicado al periodo declarado")];
    expect(parseRecord(doc(rows, "12,86")).matchesTotal).toBe(false);
  });

  it("turns date ranges into months, with overlapping days counted once", () => {
    const text = `${TITLE}
DETALLE DE PAGOS EFECTUADOS ANTERIORES A 1995
1010101010  TEXTILES UNO  10/05/1991  31/10/1991  $ 79.290  175  Pago aplicado al periodo declarado
1010101010  TEXTILES UNO  01/11/1991  10/11/1991  $ 79.290  10  Pago aplicado al periodo declarado
2020202020  TEXTILES DOS  06/11/1991  15/11/1991  $ 79.290  10  Pago aplicado al periodo declarado`;
    const { contributions } = parseColpensiones(text);
    expect(contributions).toHaveLength(8);
    expect(analyze(contributions).totalWeeks).toBeCloseTo((175 + 15) / 7);
  });

  it("counts reported days for public service, which carries no payment", () => {
    const { contributions } = parseColpensiones(`${TITLE}
DETALLE DE PERIODOS REPORTADOS POR ENTIDADES DEL SECTOR PÚBLICO QUE NO
890000000  ALCALDÍA DE PRUEBA  200001  $ 500.000  $ 0  $ 0  0  30  0`);
    expect(contributions).toEqual([
      expect.objectContaining({ employer: "ALCALDÍA DE PRUEBA", days: 30 }),
    ]);
    expect(contributions[0]).not.toHaveProperty("reportedDays");
  });

  it("adds public service to the total when the report does", () => {
    const text = `${doc([], "10,00")}
[26]TOTAL SEMANAS (cotizadas[10] + reportadas tiempos públicos[18] - simultáneos[25] )
1.012,43`;
    expect(parseColpensiones(text).statedWeeks).toBe(1012.43);
  });

  it.each([
    ["Su empleador presenta deuda por no pago", "employer-debt"],
    ["Deuda presunta, pago aplicado de periodos posteriores", "employer-debt"],
    ["Pago aplicado al periodo declarado", "employer-debt"],
    ["No registra la relación laboral en afiliación para este pago", "unregistered-job"],
    ["Pago aplicado a períodos anteriores", "applied-elsewhere"],
    ["No Vinculado Trasladado RAI", "other-fund"],
    ["*** Aporte Devuelto ***", "other-fund"],
    ["Pago vencido como trabajador independiente", "self-employed-late"],
    ["Valor del subsidio devuelto al Estado", "subsidy"],
    ["Pago en proceso de verificación", "in-process"],
    ["Ciclo doble", null],
  ])("reads %s", (note, issue) => {
    expect(readObservation(note)).toBe(issue);
  });
});

describe("itemsToLines", () => {
  const item = (x: number, y: number, str: string) => ({ str, transform: [1, 0, 0, 1, x, y] });

  it("puts names and observations that wrap back in their row", () => {
    const row = (y: number, period: string) => [
      item(22, y, "900123456"),
      item(166, y, "NO"),
      item(181, y, period),
      item(207, y, "05/02/2019"),
      item(245, y, "84F20000123456"),
      item(312, y, "$ 900.000"),
      item(361, y, "$ 144.000"),
      item(417, y, "$ 0"),
      item(449, y, "30"),
      item(465, y, "0"),
      item(76, y + 4, "COMERCIALIZADORA"),
      item(480, y + 4, "Su empleador presenta"),
      item(74, y - 3, "ANDINA S.A.S."),
      item(478, y - 3, "deuda por no pago"),
    ];
    const lines = itemsToLines([...row(639, "201901"), ...row(624, "201902")]);
    expect(lines).toHaveLength(2);
    const { contributions } = parseColpensiones([TITLE, ...lines].join("\n"));
    expect(contributions).toHaveLength(2);
    expect(contributions[1]).toMatchObject({
      employer: "COMERCIALIZADORA  ANDINA S.A.S.".replace("  ", " "),
      period: ym(2019, 2),
      issue: "employer-debt",
    });
  });

  it("keeps ordinary text in lines", () => {
    expect(
      itemsToLines([item(50, 100, "mundo"), item(10, 100.5, "hola"), item(10, 80, "fin")]),
    ).toEqual(["hola  mundo", "fin"]);
  });
});
