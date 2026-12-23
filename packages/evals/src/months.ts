export { DAYS_PER_MONTH, key, range, weeks, ym } from "@gapless/core";
export type { Contribution, DeclaredJob, YearMonth } from "@gapless/core";
import { ym, type YearMonth } from "@gapless/core";

export function ordinal(m: YearMonth): number {
  return m.year * 12 + (m.month - 1);
}

export function fromOrdinalSafe(n: number): YearMonth {
  return ym(Math.floor(n / 12), (n % 12) + 1);
}
