import { compare, ym, type YearMonth } from "./month.js";

/**
 * Colpensiones correction form for a period.
 *
 * Form 2 covers periods from January 1967 to December 1994 (the ISS era).
 * Form 3 covers January 1995 onwards.
 */
export function correctionForm(period: YearMonth): "formulario-2" | "formulario-3" {
  return compare(period, ym(1995, 1)) < 0 ? "formulario-2" : "formulario-3";
}

/** Every form a stretch of months needs: one that crosses January 1995 needs both. */
export function correctionForms(
  from: YearMonth,
  to: YearMonth = from,
): readonly ReturnType<typeof correctionForm>[] {
  return [...new Set([correctionForm(from), correctionForm(to)])];
}

/** Documents that usually prove time worked, in the order they tend to be accepted. */
export const EVIDENCE = [
  "Certificado laboral con fechas de ingreso y retiro",
  "Contrato de trabajo",
  "Desprendibles de nómina con el descuento de pensión",
  "Planillas PILA del periodo",
  "Extractos bancarios donde se vea el pago del salario",
] as const;
