import {
  DAYS_PER_MONTH,
  fromOrdinalSafe,
  key,
  ordinal,
  range,
  weeks,
  ym,
  type Contribution,
  type DeclaredJob,
  type YearMonth,
} from "./months.js";

/** Small, fast, seedable PRNG so every case is reproducible from its seed. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const EMPLOYERS = [
  ["COMERCIALIZADORA ANDINA S.A.S.", "900123456"],
  ["TRANSPORTES DEL VALLE LTDA", "800234567"],
  ["CONSTRUCTORA SABANA S.A.", "860345678"],
  ["SERVICIOS TECNICOS DEL CARIBE S.A.S.", "901456789"],
  ["DISTRIBUIDORA PACIFICO S.A.S.", "900567890"],
  ["HOSPITAL SAN RAFAEL", "890678901"],
  ["COLEGIO NUEVO HORIZONTE", "830789012"],
] as const;

export interface ExpectedFinding {
  readonly kind: "gap" | "missing-employer" | "partial-month";
  readonly from: YearMonth;
  readonly to: YearMonth;
}

export interface Case {
  readonly seed: number;
  readonly contributions: readonly Contribution[];
  readonly declaredJobs: readonly DeclaredJob[];
  /** Problems planted on purpose: what a perfect system must find. */
  readonly expected: readonly ExpectedFinding[];
  readonly totalWeeks: number;
}

/**
 * A career of a few consecutive jobs, then errors planted inside them:
 * an employer that stopped reporting for some months, and short months.
 */
export function generateCase(seed: number): Case {
  const rand = mulberry32(seed);
  const int = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));
  let cursor = ordinal(ym(int(1996, 2016), int(1, 12)));
  const contributions: Contribution[] = [];
  const declaredJobs: DeclaredJob[] = [];
  const expected: ExpectedFinding[] = [];
  const jobs = int(2, 4);
  const pool = [...EMPLOYERS].sort(() => rand() - 0.5);

  for (let j = 0; j < jobs; j++) {
    const [employer, employerId] = pool[j % pool.length] ?? EMPLOYERS[0];
    const length = int(12, 48);
    const from = fromOrdinalSafe(cursor);
    const to = fromOrdinalSafe(cursor + length - 1);
    declaredJobs.push({ employer, from, to });
    const months = range(from, to);
    // Plant at most one unpaid block per job, away from its edges.
    const unpaid =
      rand() < 0.6 && length > 8 ? { start: int(2, length - 6), size: int(1, 4) } : null;
    if (unpaid) {
      const gapFrom = months[unpaid.start];
      const gapTo = months[unpaid.start + unpaid.size - 1];
      if (gapFrom && gapTo) {
        expected.push(
          { kind: "gap", from: gapFrom, to: gapTo },
          { kind: "missing-employer", from: gapFrom, to: gapTo },
        );
      }
    }
    // Plant a short month, away from the gap and the edges.
    const short = rand() < 0.4 ? int(1, length - 2) : -1;
    months.forEach((period, i) => {
      if (unpaid && i >= unpaid.start && i < unpaid.start + unpaid.size) return;
      const isShort =
        i === short && !(unpaid && i >= unpaid.start - 1 && i <= unpaid.start + unpaid.size);
      if (isShort) expected.push({ kind: "partial-month", from: period, to: period });
      contributions.push({
        employer,
        employerId,
        period,
        days: isShort ? 15 : DAYS_PER_MONTH,
        source: `row ${String(contributions.length + 1)}`,
      });
    });
    cursor += length;
  }
  const totalWeeks = weeks(contributions.reduce((sum, c) => sum + c.days, 0));
  return { seed, contributions, declaredJobs, expected, totalWeeks };
}

/**
 * Render a case as the text a PDF reader would produce, with a fake name and ID
 * on top so the redaction step is exercised too.
 */
export function renderDocument(c: Case): string {
  const header = [
    "COLPENSIONES - REPORTE DE SEMANAS COTIZADAS (DOCUMENTO SINTÉTICO DE PRUEBA)",
    `Afiliado: PERSONA DE PRUEBA ${String(c.seed)}   C.C. 1.0${String(c.seed).padStart(2, "0")}.555.444`,
    "NIT        | EMPLEADOR                              | PERIODO | DIAS | IBC",
  ];
  const rows = c.contributions.map(
    (r) =>
      `${r.employerId ?? ""} | ${r.employer.padEnd(38)} | ${key(r.period)} | ${String(r.days).padStart(2)} | $1.${String(300 + (r.period.year % 50)).padStart(3, "0")}.000`,
  );
  return [...header, ...rows, `TOTAL SEMANAS COTIZADAS: ${c.totalWeeks.toFixed(2)}`].join("\n");
}
