import type { Finding, YearMonth } from "@gapless/core";

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

export function monthLabel(m: YearMonth): string {
  return `${MONTHS[m.month - 1] ?? "?"} ${String(m.year)}`;
}

export function weeksLabel(n: number): string {
  return n.toLocaleString("es-CO", { maximumFractionDigits: 2, minimumFractionDigits: 0 });
}

export function span(from: YearMonth, to: YearMonth): string {
  return from.year === to.year && from.month === to.month
    ? monthLabel(from)
    : `${monthLabel(from)} – ${monthLabel(to)}`;
}

export const SEVERITY_LABEL = { high: "Revisar ya", medium: "Revisar", low: "Para saber" } as const;

/** One plain-Spanish line per finding. Numbers come from the engine, never from a model. */
export function describe(f: Finding): { title: string; detail: string } {
  switch (f.kind) {
    case "gap":
      return {
        title: `Hueco de ${String(f.months)} ${f.months === 1 ? "mes" : "meses"}: ${span(f.from, f.to)}`,
        detail:
          f.declaredEmployers.length > 0
            ? `Dices que trabajabas en ${f.declaredEmployers.join(", ")}. Hay ${weeksLabel(f.weeksAtStake)} semanas en juego.`
            : `No aparece ningún aporte. Si trabajaste en esos meses, hay ${weeksLabel(f.weeksAtStake)} semanas en juego.`,
      };
    case "missing-employer":
      return {
        title: `Faltan aportes de ${f.employer}`,
        detail: `Dices que trabajabas ahí en ${span(f.from, f.to)}, y ${f.months === 1 ? "en ese mes" : `en esos ${String(f.months)} meses`} no hay ni un aporte suyo.`,
      };
    case "partial-month":
      return {
        title: `Mes incompleto: ${monthLabel(f.period)}`,
        detail: `Solo se reportaron ${String(f.days)} de 30 días. Si trabajaste el mes completo, faltan ${weeksLabel(f.weeksAtStake)} semanas.`,
      };
    case "simultaneous":
      return {
        title: `Dos empleos a la vez: ${monthLabel(f.period)}`,
        detail: `${f.employers.join(" y ")} reportaron ${String(f.reportedDays)} días. Para semanas cuenta máximo 30: es normal, no se pierde nada.`,
      };
  }
}
