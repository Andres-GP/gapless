import { daysInMonth, key, range, ym, type Contribution, type PaymentIssue } from "@gapless/core";

/**
 * Reader for Colpensiones' own report, "Reporte de semanas cotizadas en pensiones".
 *
 * The detail comes in three tables: date ranges up to 1994, one row per month since 1995, and
 * public service that was never paid to Colpensiones. Column names and what they mean are printed
 * at the end of the report itself ("Lectura del reporte de la historia laboral unificado").
 */

const MONEY = String.raw`\$\s*-?[\d.,]+`;
/** NIT, name, RA, month, payment date, reference, IBC, paid, owed, "R", days reported, days paid. */
const MONTHLY = new RegExp(
  String.raw`^(?:(\d{5,15})\s+)?(.*?)\s*(?:\b(?:SI|NO)\s+)?((?:19|20)\d{2})(0[1-9]|1[0-2])\s+(?:\d{2}/\d{2}/\d{4}\s+)?(?:[A-Z0-9-]+\s+)?${MONEY}\s+${MONEY}\s+${MONEY}\s+(?:[R0]\s+)?(\d{1,2})\s+(\d{1,2})(?:\s+(\D.*))?$`,
);
/** NIT, name, from, to, salary, days reported. The summary table prints weeks with decimals. */
const RANGE = new RegExp(
  String.raw`^(?:(\d{5,15})\s+)?(.*?)\s*(\d{2})/(\d{2})/(\d{4})\s+(\d{2})/(\d{2})/(\d{4})\s+${MONEY}\s+(\d{1,5})(?:\s+(\D.*))?$`,
);

export interface ColpensionesRecord {
  readonly contributions: Contribution[];
  readonly statedWeeks: number | null;
}

export function isColpensiones(text: string): boolean {
  return /REPORTE DE SEMANAS COTIZADAS EN PENSIONES/i.test(text);
}

/** Why a row counts fewer days than reported. Null when the observation does not say. */
export function readObservation(note: string): PaymentIssue | null {
  const s = note.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
  if (/no registra/.test(s)) return "unregistered-job";
  if (/subsid/.test(s)) return "subsidy";
  if (/\brais?\b|ahorro individual|\bafp\b|aporte devuelto/.test(s)) return "other-fund";
  if (/vencido.*independiente/.test(s)) return "self-employed-late";
  if (/periodos? (?:anterior|posterior)/.test(s) && !/deuda/.test(s)) return "applied-elsewhere";
  if (/deuda|mora/.test(s)) return "employer-debt";
  if (/verificacion|verificar|causacion/.test(s)) return "in-process";
  // Applied to its own month, but for fewer days than reported: it was paid short.
  if (/periodo\s+declarado/.test(s)) return "employer-debt";
  return null;
}

const clean = (s = "") => s.trim().replace(/\s+/g, " ");
const amount = (raw: string) => Number(raw.replace(/\./g, "").replace(",", "."));

function statedWeeks(text: string): number | null {
  const total =
    /TOTAL SEMANAS \(\s*cotizadas[^)]*\)\s*([\d.]+,\d{2})/i.exec(text) ??
    /TOTAL SEMANAS COTIZADAS:?\s*([\d.]+,\d{2})/i.exec(text);
  return total?.[1] ? amount(total[1]) : null;
}

export function parseColpensiones(text: string): ColpensionesRecord {
  const contributions: Contribution[] = [];
  const covered = new Map<string, Set<number>>();
  let publicService = false;
  for (const line of text.split(/\r?\n/).map((l) => l.trim())) {
    if (/^DETALLE DE P/i.test(line)) publicService = /SECTOR P[ÚU]BLICO/i.test(line);
    const monthly = MONTHLY.exec(line);
    if (monthly) {
      const [, nit, name, year, month, reported, paid, note] = monthly;
      const reportedDays = Math.min(Number(reported), 30);
      // Public service carries no payment: the days reported are the ones that count.
      const days = publicService ? reportedDays : Math.min(Number(paid), 30);
      const issue = days < reportedDays && note ? readObservation(note) : null;
      contributions.push({
        employer: clean(name) || nit || "Sin nombre",
        ...(nit ? { employerId: nit } : {}),
        period: ym(Number(year), Number(month)),
        days,
        ...(reportedDays > days ? { reportedDays } : {}),
        ...(issue ? { issue } : {}),
        ...(note && reportedDays > days ? { note: clean(note) } : {}),
        source: "colpensiones",
      });
      continue;
    }
    const r = RANGE.exec(line);
    if (r) contributions.push(...expand(r, covered));
  }
  return { contributions, statedWeeks: statedWeeks(text) };
}

/**
 * One contribution per month of a date range. `covered` holds the days earlier ranges already
 * count in each month, so two jobs that overlap for some days are not added twice.
 */
function expand(r: RegExpExecArray, covered: Map<string, Set<number>>): Contribution[] {
  const [, nit, name, d1, m1, y1, d2, m2, y2, reported] = r;
  const from = Date.UTC(Number(y1), Number(m1) - 1, Number(d1));
  const to = Date.UTC(Number(y2), Number(m2) - 1, Number(d2));
  if (!(from <= to)) return [];
  const total = (to - from) / 86_400_000 + 1;
  // Unpaid leave makes the days reported fewer than the days in the range: spread them.
  const share = Math.min(1, Number(reported) / total);
  return range(ym(Number(y1), Number(m1)), ym(Number(y2), Number(m2))).map((period) => {
    const end = daysInMonth(period);
    const first = Math.max(from, Date.UTC(period.year, period.month - 1, 1));
    const last = Math.min(to, Date.UTC(period.year, period.month - 1, end));
    const days = covered.get(key(period)) ?? new Set<number>();
    const before = days.size;
    for (let t = first; t <= last; t += 86_400_000) days.add(new Date(t).getUTCDate());
    covered.set(key(period), days);
    // A month that ends up full is capped anyway, and keeping its days shows both jobs.
    const own = (last - first) / 86_400_000 + 1;
    const counted = days.size === end ? own : days.size - before;
    return {
      employer: clean(name) || nit || "Sin nombre",
      ...(nit ? { employerId: nit } : {}),
      period,
      days: Math.round(counted * share),
      source: "colpensiones",
    };
  });
}
