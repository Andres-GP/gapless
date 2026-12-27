/** Working days in Colombia, to know when an answer to a petition is due. */

/** A date without time or time zone. */
export interface CalendarDay {
  readonly year: number;
  /** 1 to 12. */
  readonly month: number;
  readonly day: number;
}

const DAY = 86_400_000;
const toTime = (d: CalendarDay) => Date.UTC(d.year, d.month - 1, d.day);
const fromTime = (t: number): CalendarDay => {
  const d = new Date(t);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
};

/** Easter Sunday (Gregorian calendar, Meeus/Jones/Butcher). */
function easter(year: number): number {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const h =
    (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return toTime({ year, month: Math.floor(n / 31), day: (n % 31) + 1 });
}

/** Same date every year. */
const FIXED = [
  [1, 1],
  [5, 1],
  [7, 20],
  [8, 7],
  [12, 8],
  [12, 25],
] as const;
/** Moved to the next Monday (Ley 51 de 1983). */
const MOVED = [
  [1, 6],
  [3, 19],
  [6, 29],
  [8, 15],
  [10, 12],
  [11, 1],
  [11, 11],
] as const;
/** Days after Easter: Holy Thursday, Good Friday, Ascension, Corpus Christi, Sacred Heart. */
const FROM_EASTER = [-3, -2, 43, 64, 71] as const;

function holidays(year: number): Set<number> {
  const out = new Set(FIXED.map(([month, day]) => toTime({ year, month, day })));
  for (const [month, day] of MOVED) {
    const t = toTime({ year, month, day });
    out.add(t + ((8 - new Date(t).getUTCDay()) % 7) * DAY);
  }
  for (const offset of FROM_EASTER) out.add(easter(year) + offset * DAY);
  return out;
}

export function isBusinessDay(d: CalendarDay): boolean {
  const t = toTime(d);
  const weekday = new Date(t).getUTCDay();
  return weekday !== 0 && weekday !== 6 && !holidays(d.year).has(t);
}

/** The n-th working day after `from`, which does not count itself. */
export function addBusinessDays(from: CalendarDay, n: number): CalendarDay {
  let t = toTime(from);
  for (let left = n; left > 0;) {
    t += DAY;
    if (isBusinessDay(fromTime(t))) left--;
  }
  return fromTime(t);
}

/**
 * When the answer to a petition is due: 15 working days, or 30 in total if the entity says before
 * then that it needs more time (Ley 1755 de 2015, art. 14).
 */
export function answerDeadline(filed: CalendarDay): { due: CalendarDay; extended: CalendarDay } {
  return { due: addBusinessDays(filed, 15), extended: addBusinessDays(filed, 30) };
}
