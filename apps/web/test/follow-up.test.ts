import { describe, expect, it } from "vitest";
import { parseDay, reminder, tutela } from "@/lib/follow-up";

describe("follow-up", () => {
  it("reads only real dates", () => {
    expect(parseDay("2026-12-28")).toEqual({ year: 2026, month: 12, day: 28 });
    expect(parseDay("2026-02-30")).toBeNull();
    expect(parseDay("28/12/2026")).toBeNull();
  });

  it("writes an all-day event that crosses the end of a month", async () => {
    const ics = await reminder(
      { year: 2027, month: 1, day: 31 },
      "Colpensiones",
      new Date(0),
    ).text();
    expect(ics).toContain("DTSTART;VALUE=DATE:20270131\r\n");
    expect(ics).toContain("DTEND;VALUE=DATE:20270201\r\n");
    expect(ics).toContain("DTSTAMP:19700101T000000Z\r\n");
  });

  it("drafts the tutela with the dates and, if any, the filing number", () => {
    const text = tutela("1 de diciembre de 2026", "23 de diciembre de 2026", "2026_123");
    expect(text).toContain("El 1 de diciembre de 2026 radiqué");
    expect(text).toContain("con el número 2026_123.");
    expect(tutela("a", "b", "")).toContain("para corregir mi historia laboral.");
  });
});
