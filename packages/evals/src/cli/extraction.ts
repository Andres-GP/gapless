import { writeFileSync } from "node:fs";
import { GeminiLlm, OpenAICompatibleLlm, withRetry, type Llm } from "@gapless/ai";
import { evaluateExtraction } from "../extraction-eval.js";
import { pct } from "../metrics.js";

/*
 * Usage:
 *   GEMINI_API_KEY=... pnpm eval:extraction
 *   LOCAL_BASE_URL=http://localhost:11434/v1 LOCAL_MODEL=qwen3 pnpm eval:extraction
 * CASES defaults to 10 to stay well inside the free tier.
 */
function model(): Llm {
  const local = process.env.LOCAL_BASE_URL;
  if (local) {
    return new OpenAICompatibleLlm({ baseUrl: local, model: process.env.LOCAL_MODEL ?? "qwen3" });
  }
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("Set GEMINI_API_KEY, or LOCAL_BASE_URL for a local model.");
  const override = process.env.GEMINI_MODEL;
  return new GeminiLlm({ apiKey, ...(override ? { model: override } : {}) });
}

const llm = withRetry(model());
const n = Number(process.env.CASES ?? 10);
const run = await evaluateExtraction(
  llm,
  Array.from({ length: n }, (_, i) => 1000 + i),
);
const date = new Date().toISOString().slice(0, 10);

const lines = [
  `# Extraction evaluation, ${date}`,
  "",
  `Model: \`${llm.provider}/${llm.model}\`, ${String(n)} synthetic documents.`,
  "",
  "| Metric | Value |",
  "|---|---|",
  `| Rows, precision | ${pct(run.rows.precision)} |`,
  `| Rows, recall | ${pct(run.rows.recall)} |`,
  `| Planted problems found (end to end) | ${pct(run.findings.recall)} |`,
  `| False alarms (end to end) | ${String(run.findings.falsePositives)} |`,
  `| Self-check passed | ${pct(run.selfCheckPassRate)} |`,
  `| Needed a retry | ${pct(run.retryRate)} |`,
  `| Failed documents | ${String(run.failures)} |`,
  `| Model calls | ${String(run.calls)} |`,
  `| Tokens in / out | ${String(run.inputTokens)} / ${String(run.outputTokens)} |`,
  `| Mean latency per call | ${(run.meanLatencyMs / 1000).toFixed(2)} s |`,
  `| Cost | ${run.costUsd.toFixed(4)} USD (free tier) |`,
  ...(run.errors.length ? ["", "## Failures", "", ...run.errors.map((e) => `- ${e}`)] : []),
];

writeFileSync(
  new URL(`../../reports/extraction-${llm.model}.md`, import.meta.url),
  lines.join("\n") + "\n",
);
console.log(lines.join("\n"));
