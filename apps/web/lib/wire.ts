import { key, ym, type Contribution, type PaymentIssue } from "@gapless/core";
import { z } from "zod";

/** What crosses the network: plain JSON with months as "YYYY-MM". Shared by client and API. */

const Month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);

const ISSUE_NAMES = [
  "employer-debt",
  "unregistered-job",
  "applied-elsewhere",
  "other-fund",
  "self-employed-late",
  "subsidy",
  "in-process",
  "unexplained",
] as const satisfies readonly PaymentIssue[];

export const WireContribution = z.object({
  employer: z.string().min(1).max(200),
  employerId: z.string().max(40).optional(),
  period: Month,
  days: z.number().int().min(0).max(31),
  reportedDays: z.number().int().min(0).max(31).optional(),
  issue: z.enum(ISSUE_NAMES).optional(),
});
export type WireContribution = z.infer<typeof WireContribution>;

/** Upper bounds keep a free-tier key from being used as a general-purpose LLM proxy. */
export const LIMITS = { textChars: 120_000, contributions: 3_000, questionChars: 1_000 } as const;

export const ExtractRequest = z.object({ text: z.string().min(20).max(LIMITS.textChars) });

export const AssistRequest = z.object({
  contributions: z.array(WireContribution).min(1).max(LIMITS.contributions),
  question: z.string().trim().min(2).max(LIMITS.questionChars),
});

export interface TraceInfo {
  readonly model: string;
  readonly calls: number;
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly latencyMs: number;
  readonly costUsd: number;
}

export interface ExtractResponse {
  readonly contributions: readonly WireContribution[];
  readonly attempts: number;
  readonly check: {
    readonly expectedWeeks: number | null;
    readonly extractedWeeks: number;
    readonly passed: boolean | null;
  };
  readonly trace: TraceInfo;
}

export interface AssistResponse {
  readonly answer: string;
  readonly steps: readonly { readonly tool: string; readonly args: Record<string, unknown> }[];
  readonly grounded: boolean;
  readonly ungrounded: readonly string[];
  readonly letter: string | null;
  readonly trace: TraceInfo;
}

export interface ApiError {
  readonly error: string;
}

export function toWire(c: Contribution): WireContribution {
  return {
    employer: c.employer,
    ...(c.employerId ? { employerId: c.employerId } : {}),
    period: key(c.period),
    days: c.days,
    ...(c.reportedDays === undefined ? {} : { reportedDays: c.reportedDays }),
    ...(c.issue ? { issue: c.issue } : {}),
  };
}

export function fromWire(w: WireContribution): Contribution {
  const [y, m] = w.period.split("-").map(Number);
  return {
    employer: w.employer,
    ...(w.employerId ? { employerId: w.employerId } : {}),
    period: ym(y ?? NaN, m ?? NaN),
    days: w.days,
    ...(w.reportedDays === undefined ? {} : { reportedDays: w.reportedDays }),
    ...(w.issue ? { issue: w.issue } : {}),
  };
}
