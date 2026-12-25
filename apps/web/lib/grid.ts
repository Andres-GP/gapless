import { key, monthsOf, type Finding, type Report } from "@gapless/core";

export type CellState = "full" | "partial" | "over" | "gap" | "none";

export interface Cell {
  readonly id: string;
  readonly year: number;
  readonly month: number;
  readonly days: number;
  readonly employers: readonly string[];
  readonly state: CellState;
  /** Index into report.findings of the most severe finding on this month. */
  readonly finding: number | null;
}

const RANK = { high: 0, medium: 1, low: 2 } as const;

/** One cell per month from the first to the last year of the record, for the timeline. */
export function buildGrid(report: Report): Cell[][] {
  if (!report.first || !report.last) return [];
  const byKey = new Map(report.months.map((m) => [key(m.period), m]));
  const flagged = new Map<string, number>();
  const kinds = new Map<string, Finding["kind"]>();
  report.findings.forEach((f, i) => {
    for (const m of monthsOf(f)) {
      const k = key(m);
      const current = flagged.get(k);
      const prev = current === undefined ? undefined : report.findings[current];
      if (!prev || RANK[f.severity] < RANK[prev.severity]) {
        flagged.set(k, i);
        kinds.set(k, f.kind);
      }
    }
  });

  const rows: Cell[][] = [];
  for (let year = report.first.year; year <= report.last.year; year++) {
    const row: Cell[] = [];
    for (let month = 1; month <= 12; month++) {
      const id = `${String(year)}-${String(month).padStart(2, "0")}`;
      const summary = byKey.get(id);
      const kind = kinds.get(id);
      const days = summary?.days ?? 0;
      let state: CellState = "none";
      if (kind === "gap" || (summary ? days === 0 : kind === "missing-employer")) state = "gap";
      else if (kind === "simultaneous") state = "over";
      else if (summary && days < 30) state = "partial";
      else if (summary) state = "full";
      row.push({
        id,
        year,
        month,
        days,
        employers: summary?.employers ?? [],
        state,
        finding: flagged.get(id) ?? null,
      });
    }
    rows.push(row);
  }
  return rows;
}
