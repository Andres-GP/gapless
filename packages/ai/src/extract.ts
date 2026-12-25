import { analyze, ym, type Contribution } from "@gapless/core";
import { z } from "zod";
import type { Llm, Message } from "./llm.js";
import { redact, restore, type RedactOptions } from "./redact.js";

/**
 * Model-based reader, for records the deterministic parser cannot read
 * (scanned pages, private pension funds' layouts).
 *
 * Output is constrained with a JSON schema, validated with Zod, and then checked
 * against the document's own stated total. When the numbers disagree the model
 * gets the discrepancy back and tries again.
 */

const Row = z.object({
  employer: z.string().min(1).describe("Employer name exactly as printed"),
  employerId: z.string().nullable().describe("Employer NIT if printed, else null"),
  year: z.number().int().min(1967).max(2100),
  month: z.number().int().min(1).max(12),
  days: z.number().int().min(0).max(30).describe("Days reported for that month, 0 to 30"),
});

const Extraction = z.object({
  rows: z.array(Row).describe("One row per employer and month, in document order"),
  statedTotalWeeks: z.number().nullable().describe("Total weeks printed in the document, if any"),
});

export const EXTRACTION_SCHEMA = z.toJSONSchema(Extraction) as Record<string, unknown>;

const SYSTEM = `You read Colombian pension records (historia laboral).
Return every contribution as one row per employer and month.
- Copy employer names exactly as printed.
- "days" is the number of days reported for that month (0 to 30).
- If a line covers a date range, emit one row per month in the range.
- Tokens like [MONTO_3] or [PERSONAL_1] replace private data. Leave them out.
- Never invent rows. If a value is unreadable, skip the row.`;

export interface ExtractOptions {
  /** Weeks the document says in total. Defaults to the total the model reads from the document. */
  readonly expectedTotalWeeks?: number;
  /** Tolerance for the self-check, in weeks. */
  readonly toleranceWeeks?: number;
  readonly maxAttempts?: number;
  readonly redaction?: RedactOptions;
}

export interface ExtractResult {
  readonly contributions: readonly Contribution[];
  readonly attempts: number;
  readonly check: {
    readonly expectedWeeks: number | null;
    readonly extractedWeeks: number;
    readonly passed: boolean | null;
  };
}

export async function extractContributions(
  llm: Llm,
  documentText: string,
  options: ExtractOptions = {},
): Promise<ExtractResult> {
  const { text, vault } = redact(documentText, options.redaction);
  const maxAttempts = options.maxAttempts ?? 2;
  const tolerance = options.toleranceWeeks ?? 0.5;
  const messages: Message[] = [{ role: "user", text: `Document:\n\n${text}` }];
  let last: ExtractResult | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const result = await llm.generate({
      system: SYSTEM,
      messages,
      jsonSchema: EXTRACTION_SCHEMA,
      temperature: 0,
    });
    messages.push({ role: "model", text: result.text, toolCalls: [] });

    const parsed = Extraction.safeParse(safeJson(result.text));
    if (!parsed.success) {
      messages.push({
        role: "user",
        text: `That output was not valid: ${parsed.error.message}. Return the full corrected JSON.`,
      });
      continue;
    }
    const contributions = parsed.data.rows.map((r) => ({
      employer: restore(r.employer, vault),
      ...(r.employerId ? { employerId: restore(r.employerId, vault) } : {}),
      period: ym(r.year, r.month),
      days: r.days,
      source: "ai-extraction",
    }));
    const extractedWeeks = analyze(contributions).totalWeeks;
    const expectedWeeks = options.expectedTotalWeeks ?? parsed.data.statedTotalWeeks;
    const passed =
      expectedWeeks === null ? null : Math.abs(extractedWeeks - expectedWeeks) <= tolerance;
    last = { contributions, attempts: attempt, check: { expectedWeeks, extractedWeeks, passed } };
    if (passed !== false) return last;
    messages.push({
      role: "user",
      text: `Your rows add up to ${extractedWeeks.toFixed(2)} weeks, but the document states ${expectedWeeks?.toFixed(2) ?? "?"}. Re-read it, find the missing or duplicated months, and return the full corrected JSON.`,
    });
  }
  if (last) return last;
  throw new Error(`could not get a valid extraction after ${String(maxAttempts)} attempts`);
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
