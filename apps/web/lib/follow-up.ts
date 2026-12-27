import type { CalendarDay } from "@gapless/core";

/** What comes after filing: a reminder for the day the answer is due, and the tutela if it never came. */

const pad = (n: number) => String(n).padStart(2, "0");
const compact = (d: CalendarDay) => `${String(d.year)}${pad(d.month)}${pad(d.day)}`;

export function parseDay(value: string): CalendarDay | null {
  const m = /^(20\d{2})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return null;
  const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const d = new Date(year, month - 1, day);
  return d.getMonth() === month - 1 && d.getDate() === day ? { year, month, day } : null;
}

export const toDate = (d: CalendarDay) => new Date(d.year, d.month - 1, d.day);

/** An all-day calendar event, for Google Calendar, Outlook or the phone. */
export function reminder(due: CalendarDay, entity: string, now: Date): Blob {
  const next = new Date(due.year, due.month - 1, due.day + 1);
  const end = { year: next.getFullYear(), month: next.getMonth() + 1, day: next.getDate() };
  const stamp = now.toISOString().replace(/[-:]|\.\d{3}/g, "");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//gapless//ES",
    "BEGIN:VEVENT",
    `UID:${compact(due)}-gapless`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${compact(due)}`,
    `DTEND;VALUE=DATE:${compact(end)}`,
    `SUMMARY:Hoy vence el plazo de ${entity}`,
    "DESCRIPTION:Si no te respondieron la corrección de tu historia laboral\\, puedes preparar la tutela en gapless.",
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "DESCRIPTION:Vence el plazo",
    "TRIGGER:PT9H",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return new Blob([lines.join("\r\n") + "\r\n"], { type: "text/calendar;charset=utf-8" });
}

/**
 * Tutela for the right to an answer (arts. 23 and 86 of the Constitution, Decreto 2591 de 1991).
 * It only asks a judge to order an answer, not to decide the weeks.
 */
export function tutela(filedOn: string, dueOn: string, reference: string): string {
  return [
    "[CIUDAD], [FECHA]",
    "",
    "Señor(a) Juez (reparto)",
    "Referencia: Acción de tutela por violación del derecho de petición",
    "Accionante: [NOMBRE]",
    "Accionada: [ENTIDAD]",
    "",
    "Yo, [NOMBRE], identificado(a) con cédula de ciudadanía [CEDULA], presento acción de tutela contra [ENTIDAD] para proteger mi derecho fundamental de petición (artículos 23 y 86 de la Constitución y Decreto 2591 de 1991).",
    "",
    "Hechos",
    "",
    `1. El ${filedOn} radiqué ante [ENTIDAD] un derecho de petición para corregir mi historia laboral${reference ? `, con el número ${reference}` : ""}.`,
    `2. El plazo de quince días hábiles para responder venció el ${dueOn} (Ley 1755 de 2015, artículo 14).`,
    "3. A la fecha no he recibido una respuesta de fondo, ni un aviso de que necesitan más tiempo.",
    "",
    "Petición",
    "",
    "Solicito que se proteja mi derecho de petición y se ordene a [ENTIDAD] responder de fondo, de forma clara y completa, dentro de las cuarenta y ocho (48) horas siguientes a la notificación del fallo.",
    "",
    "Juramento",
    "",
    "Bajo la gravedad de juramento, manifiesto que no he presentado otra acción de tutela por los mismos hechos y derechos.",
    "",
    "Pruebas",
    "",
    "- Copia del derecho de petición radicado.",
    "- Constancia o número de radicado.",
    "- Copia de mi cédula de ciudadanía.",
    "",
    "Atentamente,",
    "",
    "[NOMBRE]",
    "C.C. [CEDULA]",
    "Dirección: [DIRECCION]",
    "Teléfono: [TELEFONO]",
    "Correo: [CORREO]",
  ].join("\n");
}
