import { ym, type Finding, type PaymentIssue, type YearMonth } from "@gapless/core";

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

export function monthLabel(m: YearMonth): string {
  return `${MONTHS[m.month - 1] ?? "?"} ${String(m.year)}`;
}

/** What a month input holds. Safari and Firefox show it as a plain text box, so it is checked. */
export const MONTH = /^(?:19|20)\d{2}-(?:0[1-9]|1[0-2])$/;

export function monthInput(value: string): YearMonth {
  const [y, m] = value.split("-").map(Number);
  return ym(y ?? NaN, m ?? NaN);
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

/** What happened with a month that was reported and not counted, and who has to fix it. */
export const ISSUES: Record<PaymentIssue, { title: string; why: string }> = {
  "employer-debt": {
    title: "no pagó tu pensión completa",
    why: "Te reportó, pero no pagó o pagó de menos. Cobrarle le toca al fondo, no a ti, y esa deuda no te puede quitar semanas.",
  },
  "unregistered-job": {
    title: "pagó, pero el fondo no registra el empleo",
    why: "El pago llegó. Falta que el fondo registre tu relación laboral con esa empresa para contarlo.",
  },
  "applied-elsewhere": {
    title: "tu pago se usó para otro mes",
    why: "El fondo pasó ese pago a un mes que se debía. Pide el detalle: el mes que quedó vacío también es deuda del empleador.",
  },
  "other-fund": {
    title: "el aporte quedó en otro fondo",
    why: "Estabas en un fondo privado, o el fondo cree que sí. Pide que digan a dónde fue el dinero y que lo traigan a tu historia.",
  },
  "self-employed-late": {
    title: "pagaste tarde como independiente",
    why: "Los pagos atrasados de independientes no siempre suman. Pide que digan a qué mes lo aplicaron.",
  },
  subsidy: {
    title: "faltó el subsidio del Estado",
    why: "Eran aportes subsidiados y falta una parte. Pregunta qué parte falta y cómo se completa.",
  },
  "in-process": {
    title: "pago en verificación",
    why: "El fondo todavía lo está revisando. Vuelve a descargar tu historia en unas semanas.",
  },
  unexplained: {
    title: "días reportados que no contaron",
    why: "El reporte no dice por qué. Pide que lo expliquen mes por mes.",
  },
};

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
    case "unpaid":
      return {
        title: `${f.employer}: ${ISSUES[f.issue].title}`,
        detail: `${span(f.from, f.to)}, ${weeksLabel(f.weeksAtStake)} semanas sin contar. ${ISSUES[f.issue].why}`,
      };
    case "missing-employer":
      return {
        title: `Faltan aportes de ${f.employer}`,
        detail: `Dices que trabajabas ahí en ${span(f.from, f.to)}, y ${f.months === 1 ? "en ese mes" : `en esos ${String(f.months)} meses`} no hay ni un aporte suyo. Si nunca te afilió, la empresa debe pagar esas semanas con un cálculo actuarial.`,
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
