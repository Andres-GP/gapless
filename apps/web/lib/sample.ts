import { range, ym, type Contribution, type DeclaredJob, type YearMonth } from "@gapless/core";

/**
 * A made-up history with the problems people actually find: an unpaid stretch
 * while employed, short months, two jobs at once and a job that never shows up.
 * Every name here is fictional.
 */

function job(
  employer: string,
  employerId: string,
  from: YearMonth,
  to: YearMonth,
  days: (m: YearMonth) => number | null = () => 30,
): Contribution[] {
  return range(from, to).flatMap((period) => {
    const d = days(period);
    return d === null ? [] : [{ employer, employerId, period, days: d }];
  });
}

const is = (m: YearMonth, y: number, mo: number) => m.year === y && m.month === mo;

export const SAMPLE_CONTRIBUTIONS: readonly Contribution[] = [
  ...job("COMERCIALIZADORA ANDINA S.A.S.", "900123456", ym(2009, 2), ym(2013, 6), (m) => {
    if (m.year === 2011 && m.month >= 3 && m.month <= 7) return null;
    return is(m, 2012, 11) ? 18 : 30;
  }),
  ...job("LOGÍSTICA DEL CARIBE LTDA.", "800654321", ym(2013, 8), ym(2017, 12), (m) =>
    is(m, 2015, 6) ? 22 : 30,
  ).map((c) =>
    c.period.year === 2017 && c.period.month >= 5 && c.period.month <= 9
      ? {
          ...c,
          days: 0,
          reportedDays: 30,
          issue: "employer-debt" as const,
          note: "Su empleador presenta deuda por no pago",
        }
      : c,
  ),
  ...job("ASESORÍAS PÁRAMO S.A.S.", "901777888", ym(2016, 1), ym(2016, 3), () => 15),
  ...job("FINANZAS DEL VALLE S.A.", "860111222", ym(2018, 10), ym(2024, 11), (m) =>
    is(m, 2020, 4) ? 10 : 30,
  ),
];

export const SAMPLE_DECLARED: readonly DeclaredJob[] = [
  { employer: "Comercializadora Andina", from: ym(2009, 2), to: ym(2013, 6) },
  { employer: "Constructora Sabana", from: ym(2018, 2), to: ym(2018, 8) },
];

/** Plain text like a PDF reader would produce, to show what redaction does. */
export const SAMPLE_TEXT_HEADER =
  "REPORTE DE SEMANAS COTIZADAS (EJEMPLO FICTICIO)\nAfiliado: MARÍA FERNANDA ROJAS   C.C. 52.123.456   Correo: maria.rojas@correo.com   Cel: 310 555 1234";
