import { describe, expect, it } from "vitest";
import { answerDeadline, isBusinessDay } from "../src/index.js";

const day = (year: number, month: number, d: number) => ({ year, month, day: d });

describe("Colombian working days", () => {
  it("knows every weekday holiday of 2026", () => {
    const off: string[] = [];
    for (let t = Date.UTC(2026, 0, 1); t < Date.UTC(2027, 0, 1); t += 86_400_000) {
      const d = new Date(t);
      const weekday = d.getUTCDay();
      if (weekday === 0 || weekday === 6) continue;
      if (!isBusinessDay(day(2026, d.getUTCMonth() + 1, d.getUTCDate())))
        off.push(d.toISOString().slice(5, 10));
    }
    expect(off).toEqual([
      ...["01-01", "01-12", "03-23", "04-02", "04-03", "05-01", "05-18", "06-08", "06-15"],
      ...["06-29", "07-20", "08-07", "08-17", "10-12", "11-02", "11-16", "12-08", "12-25"],
    ]);
  });

  it("rests on weekends", () => {
    expect(isBusinessDay(day(2026, 12, 26))).toBe(false);
    expect(isBusinessDay(day(2026, 12, 28))).toBe(true);
  });

  it("counts 15 days, or 30 with an extension, across the holidays", () => {
    // 1 January, and 11 January (Epiphany), do not count.
    expect(answerDeadline(day(2026, 12, 28))).toEqual({
      due: day(2027, 1, 20),
      extended: day(2027, 2, 10),
    });
  });
});
