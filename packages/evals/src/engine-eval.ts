import { analyze, key, type Contribution, type Finding } from "@gapless/core";
import { score, type Score } from "./metrics.js";
import { generateCase, type ExpectedFinding } from "./synthetic.js";

const KINDS = ["gap", "missing-employer", "partial-month"] as const;
type Kind = (typeof KINDS)[number];

function findingKey(
  kind: string,
  from: { year: number; month: number },
  to: { year: number; month: number },
): string {
  return `${kind}:${key(from)}:${key(to)}`;
}

export function expectedKeys(expected: readonly ExpectedFinding[], kind: Kind): string[] {
  return expected.filter((e) => e.kind === kind).map((e) => findingKey(e.kind, e.from, e.to));
}

export function foundKeys(findings: readonly Finding[], kind: Kind): string[] {
  return findings
    .filter((f) => f.kind === kind)
    .map((f) =>
      "period" in f ? findingKey(f.kind, f.period, f.period) : findingKey(f.kind, f.from, f.to),
    );
}

export type KindScores = Record<Kind, Score>;

/** Run the engine on `contributions` per case and score it against the planted errors. */
export function evaluate(
  seeds: readonly number[],
  read: (seed: number) => readonly Contribution[] = (seed) => generateCase(seed).contributions,
): KindScores {
  const expected: Record<Kind, string[]> = { gap: [], "missing-employer": [], "partial-month": [] };
  const found: Record<Kind, string[]> = { gap: [], "missing-employer": [], "partial-month": [] };
  for (const seed of seeds) {
    const c = generateCase(seed);
    const report = analyze(read(seed), { declaredJobs: c.declaredJobs });
    for (const kind of KINDS) {
      expected[kind].push(...expectedKeys(c.expected, kind).map((k) => `${String(seed)}/${k}`));
      found[kind].push(...foundKeys(report.findings, kind).map((k) => `${String(seed)}/${k}`));
    }
  }
  return {
    gap: score(expected.gap, found.gap),
    "missing-employer": score(expected["missing-employer"], found["missing-employer"]),
    "partial-month": score(expected["partial-month"], found["partial-month"]),
  };
}
