import { extractContributions, Tracer, type Llm } from "@gapless/ai";
import { analyze, key, type Contribution } from "@gapless/core";
import { expectedKeys, foundKeys } from "./engine-eval.js";
import { score, type Score } from "./metrics.js";
import { generateCase, renderDocument } from "./synthetic.js";

export interface ExtractionRun {
  readonly rows: Score;
  /** End to end: planted problems found after reading the document with the model. */
  readonly findings: Score;
  readonly selfCheckPassRate: number;
  readonly retryRate: number;
  readonly failures: number;
  /** Why each failed document failed, so a bad run can be diagnosed from the report. */
  readonly errors: readonly string[];
  readonly calls: number;
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly meanLatencyMs: number;
  readonly costUsd: number;
}

const KINDS = ["gap", "missing-employer", "partial-month"] as const;

function rowKey(c: Contribution): string {
  return `${c.employer}|${key(c.period)}|${String(c.days)}`;
}

/** Read synthetic documents with a real model and score rows and findings. */
export async function evaluateExtraction(
  llm: Llm,
  seeds: readonly number[],
): Promise<ExtractionRun> {
  const tracer = new Tracer();
  const traced = tracer.wrap(llm, "extraction");
  const want: string[] = [];
  const got: string[] = [];
  const wantFindings: string[] = [];
  const gotFindings: string[] = [];
  let passed = 0;
  let retried = 0;
  let failures = 0;
  const errors: string[] = [];

  for (const seed of seeds) {
    const c = generateCase(seed);
    const tag = (k: string) => `${String(seed)}/${k}`;
    want.push(...c.contributions.map((r) => tag(rowKey(r))));
    for (const kind of KINDS) wantFindings.push(...expectedKeys(c.expected, kind).map(tag));
    try {
      const result = await extractContributions(traced, renderDocument(c));
      got.push(...result.contributions.map((r) => tag(rowKey(r))));
      if (result.check.passed) passed++;
      if (result.attempts > 1) retried++;
      const report = analyze(result.contributions, { declaredJobs: c.declaredJobs });
      for (const kind of KINDS) gotFindings.push(...foundKeys(report.findings, kind).map(tag));
    } catch (error) {
      failures++;
      const message = error instanceof Error ? error.message : String(error);
      errors.push(`seed ${String(seed)}: ${message.replace(/\s+/g, " ").slice(0, 200)}`);
    }
  }
  const summary = tracer.summary();
  return {
    rows: score(want, got),
    findings: score(wantFindings, gotFindings),
    selfCheckPassRate: passed / seeds.length,
    retryRate: retried / seeds.length,
    failures,
    errors,
    calls: summary.calls,
    inputTokens: summary.inputTokens,
    outputTokens: summary.outputTokens,
    meanLatencyMs: summary.calls ? summary.latencyMs / summary.calls : 0,
    costUsd: summary.costUsd,
  };
}
