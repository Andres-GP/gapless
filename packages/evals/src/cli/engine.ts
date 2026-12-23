import { writeFileSync } from "node:fs";
import { evaluate } from "../engine-eval.js";
import { pct } from "../metrics.js";

const n = Number(process.env.CASES ?? 500);
const scores = evaluate(Array.from({ length: n }, (_, i) => i + 1));

const lines = [
  "# Engine evaluation",
  "",
  `${String(n)} synthetic histories with planted errors.`,
  "",
  "| Finding | Precision | Recall | F1 | Planted |",
  "|---|---|---|---|---|",
  ...Object.entries(scores).map(
    ([kind, s]) =>
      `| ${kind} | ${pct(s.precision)} | ${pct(s.recall)} | ${pct(s.f1)} | ${String(s.truePositives + s.falseNegatives)} |`,
  ),
];

writeFileSync(new URL("../../reports/engine.md", import.meta.url), lines.join("\n") + "\n");
console.log(lines.join("\n"));
