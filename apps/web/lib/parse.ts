import { analyze, ym, type Contribution } from "@gapless/core";

/**
 * Deterministic reader for tabular records: one line per employer and month,
 * with a NIT, the employer, the period (YYYY-MM or YYYYMM) and the days.
 * It runs first, in the browser, for free; the model is the fallback for
 * layouts it cannot read. The document's own stated total decides which one
 * is trusted.
 */

const ROW =
  /^\s*(\d{6,12})?\s*\|?\s*([A-ZÁÉÍÓÚÑÜ0-9][^|]*?)\s*\|\s*((?:19|20)\d{2})[-/]?(0[1-9]|1[0-2])\s*\|\s*(\d{1,2})\b/iu;
const TOTAL = /total\s+(?:de\s+)?semanas(?:\s+cotizadas)?\s*:?\s*([\d.,]+)/i;

export interface ParseResult {
  readonly contributions: Contribution[];
  readonly statedWeeks: number | null;
  readonly extractedWeeks: number;
  /** True when the rows add up to the total the document states (±0.5 weeks). */
  readonly matchesTotal: boolean | null;
}

function number(text: string): number {
  // "1.234,56" and "1234.56" both become 1234.56
  const normalized = /,\d{1,2}$/.test(text)
    ? text.replace(/\./g, "").replace(",", ".")
    : text.replace(/,/g, "");
  return Number(normalized);
}

export function parseRecord(text: string): ParseResult {
  const contributions: Contribution[] = [];
  let statedWeeks: number | null = null;
  for (const line of text.split(/\r?\n/)) {
    const total = TOTAL.exec(line);
    if (total?.[1]) {
      statedWeeks = number(total[1]);
      continue;
    }
    const m = ROW.exec(line);
    if (!m) continue;
    const [, nit, employer, year, month, days] = m;
    const d = Number(days);
    if (!employer || d > 30) continue;
    contributions.push({
      employer: employer.trim(),
      ...(nit ? { employerId: nit } : {}),
      period: ym(Number(year), Number(month)),
      days: d,
      source: "tabla",
    });
  }
  const extractedWeeks = analyze(contributions).totalWeeks;
  return {
    contributions,
    statedWeeks,
    extractedWeeks,
    matchesTotal: statedWeeks === null ? null : Math.abs(statedWeeks - extractedWeeks) <= 0.5,
  };
}
