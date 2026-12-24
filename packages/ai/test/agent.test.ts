import { range, ym, type Contribution } from "@gapless/core";
import { describe, expect, it } from "vitest";
import { TOOLS, numbersIn, runAgent, ungroundedNumbers } from "../src/index.js";
import { ScriptedLlm } from "./fake.js";

const history: Contribution[] = [
  ...range(ym(2019, 1), ym(2019, 6)).map((period) => ({ employer: "ACME", period, days: 30 })),
  ...range(ym(2019, 10), ym(2019, 12)).map((period) => ({ employer: "ACME", period, days: 30 })),
];

describe("runAgent", () => {
  it("calls tools, then answers with grounded numbers", async () => {
    const llm = new ScriptedLlm([
      {
        calls: [
          {
            id: "1",
            name: "analyze_history",
            args: { declared_jobs: [{ employer: "ACME", from: "2019-01", to: "2019-12" }] },
          },
        ],
      },
      {
        calls: [
          { name: "draft_correction_request", args: { finding_ids: [1] } },
          { name: "evidence_checklist", args: {} },
        ],
      },
      "Tienes 38.57 semanas. Falta el periodo 2019-07 a 2019-09 (12.86 semanas). Usa el formulario 3.",
    ]);
    const result = await runAgent(llm, history, "Trabajé en ACME todo 2019");
    expect(result.grounded).toBe(true);
    expect(result.steps.map((s) => s.tool)).toEqual([
      "analyze_history",
      "draft_correction_request",
      "evidence_checklist",
    ]);
    const letter = (result.steps[1]?.output as { letter: string }).letter;
    expect(letter).toContain("2019-07 a 2019-09");
    expect(letter).toContain("[NOMBRE]");
    expect(letter).toContain("Señores de [ENTIDAD]");
    expect(letter).toContain("Dirección: [DIRECCION]");
    expect(llm.requests[0]?.tools).toBe(TOOLS);
  });

  it("sends invented numbers back once, then flags them", async () => {
    const llm = new ScriptedLlm([
      { calls: [{ name: "analyze_history", args: {} }] },
      "Tienes 41.20 semanas.",
      "Tienes 41.20 semanas, de verdad.",
    ]);
    const result = await runAgent(llm, history, "¿Cuántas semanas tengo?");
    expect(result.grounded).toBe(false);
    expect(result.ungrounded).toEqual(["41.20"]);
    expect(JSON.stringify(llm.requests[2]?.messages.at(-1))).toContain("41.20");
  });

  it("returns tool errors to the model instead of crashing", async () => {
    const llm = new ScriptedLlm([
      { calls: [{ name: "draft_correction_request", args: { finding_ids: [9] } }] },
      {
        calls: [
          {
            name: "analyze_history",
            args: { declared_jobs: [{ employer: "X", from: "2019", to: "2019-02" }] },
          },
        ],
      },
      { calls: [{ name: "nope", args: {} }] },
      "Listo.",
    ]);
    const result = await runAgent(llm, history, "hola");
    expect(result.steps.map((s) => s.output)).toEqual([
      { error: "Unknown finding ids. Call analyze_history first." },
      { error: expect.stringContaining("YYYY-MM") as unknown },
      { error: "Unknown tool nope" },
    ]);
    expect(result.answer).toBe("Listo.");
  });

  it("stops after the step budget", async () => {
    const loop = Array.from({ length: 3 }, () => ({
      calls: [{ name: "evidence_checklist", args: {} }],
    }));
    await expect(runAgent(new ScriptedLlm(loop), history, "x", { maxSteps: 3 })).rejects.toThrow(
      /3 steps/,
    );
  });

  it("describes every finding kind", async () => {
    const tricky: Contribution[] = [
      { employer: "A", period: ym(2020, 1), days: 30 },
      { employer: "A", period: ym(2020, 2), days: 30 },
      { employer: "B", period: ym(2020, 2), days: 30 },
      { employer: "A", period: ym(2020, 3), days: 10 },
      { employer: "A", period: ym(2020, 4), days: 30 },
    ];
    const llm = new ScriptedLlm([
      {
        calls: [
          {
            name: "analyze_history",
            args: { declared_jobs: [{ employer: "C", from: "1994-12", to: "1994-12" }] },
          },
        ],
      },
      { calls: [{ name: "draft_correction_request", args: { finding_ids: [1, 2] } }] },
      "ok",
    ]);
    const result = await runAgent(llm, tricky, "x");
    const findings = (
      result.steps[0]?.output as { findings: { kind: string; correction_form: string }[] }
    ).findings;
    expect(findings.map((f) => f.kind)).toEqual([
      "missing-employer",
      "simultaneous",
      "partial-month",
    ]);
    expect(findings[0]?.correction_form).toBe("formulario-2");
    expect((result.steps[1]?.output as { letter: string }).letter).toContain("Periodo 2020-02.");
  });
});

describe("grounding", () => {
  it("collects numbers from nested tool output", () => {
    expect([...numbersIn({ a: [1.5, "2019-07"], b: { c: "x 3,25" }, d: null })]).toEqual([
      1.5, 2019, 7, 3.25,
    ]);
  });

  it("matches at the written precision and allows small integers", () => {
    const grounded = new Set([12.857142, 2019]);
    expect(ungroundedNumbers("12.86 y 12,9 y 13 y 2019 y 3 meses y 47 semanas", grounded)).toEqual([
      "47",
    ]);
  });
});
