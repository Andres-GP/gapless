import { analyze, range, ym, type Contribution, type PaymentIssue } from "@gapless/core";
import { describe, expect, it } from "vitest";
import { correctionLetter, describeFinding } from "../src/agent.js";

const row = (month: number, issue?: PaymentIssue): Contribution => ({
  employer: "ACME",
  period: ym(2020, month),
  days: issue ? 0 : 30,
  ...(issue ? { reportedDays: 30, issue } : {}),
});
const letter = (rows: Contribution[]) =>
  correctionLetter(analyze(rows).findings.map((f, i) => describeFinding(f, i + 1)));

describe("correctionLetter", () => {
  it("asks the fund to count and collect what the employer owes", () => {
    const text = letter([row(1), row(2, "employer-debt"), row(3)]);
    expect(text).toContain("- Periodo 2020-02 con ACME.");
    expect(text).toContain("artículo 24 de la Ley 100 de 1993");
    expect(text).not.toContain("cálculo actuarial");
    expect(text).not.toMatch(/^1\. /m);
  });

  it("does not double the period after S.A.S.", () => {
    const rows = [row(1), row(2, "employer-debt"), row(3)];
    const text = letter(rows.map((r) => ({ ...r, employer: "ACME S.A.S." })));
    expect(text).toContain("con ACME S.A.S.\n");
  });

  it("lists a hole once when a remembered job explains part of it", () => {
    const rows = [1, 2, 9, 10].map((m) => row(m));
    const job = { employer: "BETA", from: ym(2020, 4), to: ym(2020, 7) };
    const { findings } = analyze(rows, { declaredJobs: [job] });
    const text = correctionLetter(findings.map((f, i) => describeFinding(f, i + 1)));
    expect(text.match(/^- .*$/gm)?.sort()).toEqual([
      "- Periodo 2020-03.",
      "- Periodo 2020-04 a 2020-07 con BETA.",
      "- Periodo 2020-08.",
    ]);
  });

  it("numbers one claim per cause", () => {
    const rows = range(ym(2020, 1), ym(2020, 9)).map((m) =>
      row(
        m.month,
        ({ 2: "employer-debt", 4: "other-fund", 6: "unregistered-job" } as const)[m.month],
      ),
    );
    const text = letter(rows.filter((r) => r.period.month !== 8));
    expect(text.match(/^\d\. .*:$/gm)).toHaveLength(4);
    expect(text).toContain("a qué periodo o a qué entidad se aplicó cada pago");
    expect(text).toContain("- Periodo 2020-08.");
    expect(text).toContain("cálculo actuarial");
  });
});
