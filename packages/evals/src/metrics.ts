export interface Score {
  readonly truePositives: number;
  readonly falsePositives: number;
  readonly falseNegatives: number;
  readonly precision: number;
  readonly recall: number;
  readonly f1: number;
}

/** Precision, recall and F1 of `predicted` against `expected`, compared by key. */
export function score(expected: Iterable<string>, predicted: Iterable<string>): Score {
  const want = new Set(expected);
  const got = new Set(predicted);
  const truePositives = [...got].filter((k) => want.has(k)).length;
  const falsePositives = got.size - truePositives;
  const falseNegatives = want.size - truePositives;
  const precision = got.size === 0 ? 1 : truePositives / got.size;
  const recall = want.size === 0 ? 1 : truePositives / want.size;
  const f1 = precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall);
  return { truePositives, falsePositives, falseNegatives, precision, recall, f1 };
}

export function pct(n: number): string {
  return `${(n * 100).toFixed(1)}%`;
}
