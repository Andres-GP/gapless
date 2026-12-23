import type { GenerateRequest, GenerateResult, Llm } from "@gapless/ai";
import { analyze } from "@gapless/core";
import { describe, expect, it } from "vitest";
import { evaluate } from "../src/engine-eval.js";
import { evaluateExtraction } from "../src/extraction-eval.js";
import { score } from "../src/metrics.js";
import { generateCase, mulberry32, renderDocument } from "../src/synthetic.js";

const seeds = Array.from({ length: 300 }, (_, i) => i + 1);

describe("synthetic cases", () => {
  it("are reproducible from their seed", () => {
    expect(generateCase(7)).toEqual(generateCase(7));
    expect(mulberry32(1)()).toBe(mulberry32(1)());
  });

  it("plant every kind of problem across the set", () => {
    const kinds = new Set(seeds.flatMap((s) => generateCase(s).expected.map((e) => e.kind)));
    expect(kinds).toEqual(new Set(["gap", "missing-employer", "partial-month"]));
  });

  it("render a document whose stated total matches the rows", () => {
    const c = generateCase(3);
    expect(renderDocument(c)).toContain(`TOTAL SEMANAS COTIZADAS: ${c.totalWeeks.toFixed(2)}`);
    expect(analyze(c.contributions).totalWeeks).toBeCloseTo(c.totalWeeks, 10);
  });
});

describe("engine evaluation (regression gate)", () => {
  it("finds every planted problem with no false alarms", () => {
    for (const s of Object.values(evaluate(seeds))) {
      expect(s.recall).toBe(1);
      expect(s.precision).toBe(1);
    }
  });

  it("notices when the reader drops rows", () => {
    const lossy = evaluate(seeds.slice(0, 50), (seed) =>
      generateCase(seed).contributions.filter((_, i) => i % 9 !== 4),
    );
    expect(lossy.gap.precision).toBeLessThan(1);
  });
});

describe("metrics", () => {
  it("compute precision, recall and F1", () => {
    expect(score(["a", "b"], ["b", "c"])).toMatchObject({ precision: 0.5, recall: 0.5, f1: 0.5 });
    expect(score([], [])).toMatchObject({ precision: 1, recall: 1 });
    expect(score(["a"], ["b"]).f1).toBe(0);
  });
});

/** Reads the synthetic table with a regex instead of a model: the ceiling a model should reach. */
const ROW = /^(\d*) \| (.+?)\s+\| (\d{4})-(\d{2}) \| +(\d+) \|/gm;
const TOTAL = /TOTAL SEMANAS COTIZADAS: ([\d.]+)/;

const perfect: Llm = {
  provider: "fake",
  model: "parser",
  generate(request: GenerateRequest): Promise<GenerateResult> {
    const first = request.messages[0];
    const doc = first?.role === "user" ? first.text : "";
    const rows = [...doc.matchAll(ROW)].map((m) => ({
      employer: m[2] ?? "",
      employerId: m[1] ? m[1] : null,
      year: Number(m[3]),
      month: Number(m[4]),
      days: Number(m[5]),
    }));
    const total = TOTAL.exec(doc)?.[1];
    return Promise.resolve({
      text: JSON.stringify({ rows, statedTotalWeeks: total ? Number(total) : null }),
      toolCalls: [],
      usage: { inputTokens: 1000, outputTokens: 400 },
    });
  },
};

describe("extraction evaluation", () => {
  it("scores a perfect reader at 100% and reports usage", async () => {
    const run = await evaluateExtraction(perfect, [1, 2, 3]);
    expect(run.rows).toMatchObject({ precision: 1, recall: 1 });
    expect(run.findings.recall).toBe(1);
    expect(run.selfCheckPassRate).toBe(1);
    expect(run.calls).toBe(3);
    expect(run.inputTokens).toBe(3000);
  });

  it("counts failed documents", async () => {
    const broken: Llm = {
      provider: "fake",
      model: "x",
      generate: () => Promise.reject(new Error("quota")),
    };
    const run = await evaluateExtraction(broken, [1]);
    expect(run.failures).toBe(1);
    expect(run.errors).toEqual(["seed 1: quota"]);
    expect(run.rows.recall).toBe(0);
  });
});
