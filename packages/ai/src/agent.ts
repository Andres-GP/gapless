import {
  ordinal,
  fromOrdinal,
  EVIDENCE,
  analyze,
  correctionForms,
  key,
  ym,
  type Contribution,
  type DeclaredJob,
  type Finding,
  type PaymentIssue,
  type YearMonth,
} from "@gapless/core";
import { z } from "zod";
import type { Llm, Message, ToolCall, ToolResult, ToolSpec } from "./llm.js";

/**
 * A small tool-using agent that explains a pension history and prepares the
 * correction request.
 *
 * The model never sees the raw document: it works on structured data returned by
 * deterministic tools, which removes most of the room for prompt injection and for
 * made-up numbers. A final check rejects any number that no tool produced.
 */

const MonthText = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "use YYYY-MM");

const AnalyzeArgs = z.object({
  declared_jobs: z
    .array(z.object({ employer: z.string().min(1), from: MonthText, to: MonthText }))
    .optional()
    .describe("Jobs the person says they had. Include every one they mention."),
});
const DraftArgs = z.object({
  finding_ids: z.array(z.number().int().min(1)).min(1).describe("Ids from analyze_history"),
});
const NoArgs = z.object({});

export const TOOLS: readonly ToolSpec[] = [
  {
    name: "analyze_history",
    description:
      "Count weeks and find problems in the pension history: months reported but not counted and their cause, gaps, short months, simultaneous jobs and declared jobs missing from the record. Call it again whenever the person mentions a job.",
    parameters: z.toJSONSchema(AnalyzeArgs),
  },
  {
    name: "evidence_checklist",
    description: "Documents that usually prove time worked, to attach to a correction request.",
    parameters: z.toJSONSchema(NoArgs),
  },
  {
    name: "draft_correction_request",
    description:
      "Draft the formal correction request (derecho de petición) for the given findings. Personal data stays as placeholders.",
    parameters: z.toJSONSchema(DraftArgs),
  },
];

const SYSTEM = `You help people in Colombia review their pension history (historia laboral), from Colpensiones or a private fund (Porvenir, Protección, Colfondos, Skandia).
Speak plain Spanish, short sentences, no legal jargon.
- Always call analyze_history before talking about weeks or problems.
- Use only numbers that come from tool results. Never compute or estimate numbers yourself.
- Explain the most important findings first, and say which correction form applies (forms 2 and 3 are Colpensiones; private funds have their own process).
- When the cause is employer-debt, say that collecting it is the fund's duty and that the person must not lose those weeks.
- If the person mentions jobs, call analyze_history again with declared_jobs.
- Be clear that this is guidance, not legal advice.`;

function parseMonth(text: string): YearMonth {
  const [y, m] = text.split("-").map(Number);
  return ym(y ?? NaN, m ?? NaN);
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}

/** A finding as plain data, the shape tools return and the letter reads. */
export function describeFinding(f: Finding, id: number): Record<string, unknown> {
  const forms = "period" in f ? correctionForms(f.period) : correctionForms(f.from, f.to);
  const base = { id, kind: f.kind, severity: f.severity, correction_form: forms.join(" y ") };
  switch (f.kind) {
    case "gap":
      return {
        ...base,
        from: key(f.from),
        to: key(f.to),
        months: f.months,
        weeks_at_stake: round(f.weeksAtStake),
        declared_employers: f.declaredEmployers,
      };
    case "unpaid":
      return {
        ...base,
        cause: f.issue,
        employer: f.employer,
        from: key(f.from),
        to: key(f.to),
        months: f.months,
        weeks_at_stake: round(f.weeksAtStake),
      };
    case "missing-employer":
      return { ...base, employer: f.employer, from: key(f.from), to: key(f.to), months: f.months };
    case "partial-month":
      return {
        ...base,
        period: key(f.period),
        days: f.days,
        weeks_at_stake: round(f.weeksAtStake),
      };
    case "simultaneous":
      return {
        ...base,
        period: key(f.period),
        employers: f.employers,
        reported_days: f.reportedDays,
      };
  }
}

type Claim = PaymentIssue | "missing";

const claimCause = (f: Record<string, unknown>): Claim =>
  f.kind === "unpaid" ? (f.cause as PaymentIssue) : "missing";

/** What to ask for, by cause. The fund answers for the first ones even if the employer never paid. */
const CLAIMS: readonly { causes: readonly Claim[]; intro: string; ask: string }[] = [
  {
    causes: ["employer-debt"],
    intro: "Mi empleador reportó estos periodos y no los pagó, o los pagó de forma incompleta:",
    ask: "Solicito que se cuenten completos en mi historia laboral y que la entidad adelante el cobro al empleador, como le corresponde según el artículo 24 de la Ley 100 de 1993. La mora del empleador no se le puede trasladar al trabajador (Corte Constitucional, sentencias T-043 de 2025 y T-185 de 2026).",
  },
  {
    causes: ["unregistered-job"],
    intro:
      "La entidad recibió el pago de estos periodos, pero no registra mi relación laboral con el empleador:",
    ask: "Solicito que se registre esa relación laboral y se cuenten las semanas pagadas.",
  },
  {
    causes: ["applied-elsewhere", "other-fund", "self-employed-late", "subsidy"],
    intro: "En estos periodos hay aportes que no se ven reflejados en mis semanas:",
    ask: "Solicito que se me informe a qué periodo o a qué entidad se aplicó cada pago, y que se hagan los ajustes o traslados necesarios para contar esas semanas.",
  },
  {
    causes: ["in-process", "unexplained"],
    intro: "En estos periodos se reportaron días que no se contaron:",
    ask: "Solicito que se cuenten o que se me explique la razón, periodo por periodo.",
  },
  {
    causes: ["missing"],
    intro: "Estos periodos no aparecen en mi historia laboral o aparecen incompletos:",
    ask: "Solicito que se incluyan las semanas correspondientes. Si el empleador no me afilió, solicito que se me indique el trámite para que pague el cálculo actuarial de ese tiempo.",
  },
];

/** A hole and the remembered job that explains it are one claim: keep the job, and only what it leaves out of the hole. */
function withoutRepeats(findings: readonly Record<string, unknown>[]): Record<string, unknown>[] {
  const bounds = (f: Record<string, unknown>) =>
    [f.from ?? f.period, f.to ?? f.period].map((m) => ordinal(parseMonth(String(m)))) as [
      number,
      number,
    ];
  const jobs = findings.filter((f) => f.kind === "missing-employer").map(bounds);
  return findings.flatMap((f) => {
    if (f.kind !== "gap" && f.kind !== "partial-month") return [f];
    const [from, to] = bounds(f);
    const runs: [number, number][] = [];
    for (let n = from; n <= to; n++) {
      if (jobs.some(([a, b]) => a <= n && n <= b)) continue;
      const last = runs.at(-1);
      if (last?.[1] === n - 1) last[1] = n;
      else runs.push([n, n]);
    }
    return runs.map(([a, b]) => ({
      ...f,
      period: undefined,
      from: key(fromOrdinal(a)),
      to: key(fromOrdinal(b)),
    }));
  });
}

/**
 * The correction request (derecho de petición). Personal data, the entity and the date stay as
 * placeholders like [NOMBRE]: the browser fills them, so they never reach the model.
 */
export function correctionLetter(findings: readonly Record<string, unknown>[]): string {
  const line = (f: Record<string, unknown>) => {
    const when =
      typeof f.period === "string"
        ? f.period
        : f.from === f.to
          ? String(f.from)
          : `${String(f.from)} a ${String(f.to)}`;
    const who = typeof f.employer === "string" ? ` con ${f.employer}` : "";
    return `- Periodo ${when}${who}`.replace(/\.?$/, ".");
  };
  const claims = withoutRepeats(findings);
  const sections = CLAIMS.flatMap(({ causes, intro, ask }) => {
    const chosen = claims.filter((f) => causes.includes(claimCause(f)));
    return chosen.length ? [[intro, "", ...chosen.map(line), "", ask, ""]] : [];
  });
  return [
    "[CIUDAD], [FECHA]",
    "",
    "Señores de [ENTIDAD]",
    "Referencia: Derecho de petición, corrección de historia laboral",
    "",
    "Yo, [NOMBRE], identificado(a) con cédula de ciudadanía [CEDULA], en ejercicio del derecho de petición (artículo 23 de la Constitución y Ley 1755 de 2015), solicito revisar y corregir mi historia laboral.",
    "",
    ...sections.flatMap((s, i) =>
      sections.length > 1 ? [`${String(i + 1)}. ${s[0] ?? ""}`, ...s.slice(1)] : s,
    ),
    "Adjunto los documentos que tengo sobre el tiempo laborado. Solicito una respuesta de fondo, por escrito y periodo por periodo: qué se corrigió, qué no y por qué. Solicito también que no se retiren semanas ya reconocidas sin explicarme antes las razones (Corte Constitucional, sentencia SU-405 de 2021).",
    "",
    "Recibiré la respuesta en la dirección y el correo que aparecen abajo.",
    "",
    "Atentamente,",
    "",
    "[NOMBRE]",
    "C.C. [CEDULA]",
    "Dirección: [DIRECCION]",
    "Teléfono: [TELEFONO]",
    "Correo: [CORREO]",
  ].join("\n");
}

/** Parse a number as written in Spanish ("1.324,29") or English ("1,324.29") text. */
export function parseNumber(raw: string): number {
  if (/^\d{1,3}(?:\.\d{3})+(?:,\d+)?$/.test(raw))
    return Number(raw.replace(/\./g, "").replace(",", "."));
  if (/^\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(raw)) return Number(raw.replace(/,/g, ""));
  return Number(raw.replace(",", "."));
}

const NUMBER = /\d+(?:[.,]\d+)*/g;

/** Every number that appears in a tool output, including the parts of "2019-07". */
export function numbersIn(value: unknown, out: Set<number> = new Set<number>()): Set<number> {
  if (typeof value === "number") out.add(value);
  else if (typeof value === "string")
    for (const m of value.matchAll(NUMBER)) out.add(parseNumber(m[0]));
  else if (Array.isArray(value)) for (const v of value) numbersIn(v, out);
  else if (value && typeof value === "object")
    for (const v of Object.values(value)) numbersIn(v, out);
  return out;
}

/**
 * Numbers in `text` that no tool produced. Small integers (list numbering, "2 meses")
 * are allowed, and values match at the precision they were written with.
 */
export function ungroundedNumbers(text: string, grounded: ReadonlySet<number>): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(NUMBER)) {
    const raw = m[0];
    const n = parseNumber(raw);
    if (Number.isInteger(n) && n <= 12) continue;
    const decimals = Number.isInteger(n) ? 0 : (/[.,](\d+)$/.exec(raw)?.[1]?.length ?? 0);
    const factor = 10 ** decimals;
    const ok = [...grounded].some((g) => Math.round(g * factor) === Math.round(n * factor));
    if (!ok) out.push(raw);
  }
  return out;
}

export interface AgentStep {
  readonly tool: string;
  readonly args: Record<string, unknown>;
  readonly output: unknown;
}

export interface AgentResult {
  readonly answer: string;
  readonly steps: readonly AgentStep[];
  /** False when the answer still had numbers no tool produced. The UI must flag it. */
  readonly grounded: boolean;
  readonly ungrounded: readonly string[];
}

export interface AgentOptions {
  readonly maxSteps?: number;
}

export async function runAgent(
  llm: Llm,
  contributions: readonly Contribution[],
  userMessage: string,
  options: AgentOptions = {},
): Promise<AgentResult> {
  const maxSteps = options.maxSteps ?? 8;
  const messages: Message[] = [{ role: "user", text: userMessage }];
  const steps: AgentStep[] = [];
  // Numbers the person wrote ("trabajé 18 meses") may be repeated back to them.
  const grounded = numbersIn(userMessage);
  let lastFindings: Record<string, unknown>[] = [];
  let retriedGrounding = false;

  const execute = (call: ToolCall): unknown => {
    switch (call.name) {
      case "analyze_history": {
        const args = AnalyzeArgs.parse(call.args);
        const declaredJobs: DeclaredJob[] = (args.declared_jobs ?? []).map((j) => ({
          employer: j.employer,
          from: parseMonth(j.from),
          to: parseMonth(j.to),
        }));
        const report = analyze(contributions, { declaredJobs });
        lastFindings = report.findings.map((f, i) => describeFinding(f, i + 1));
        return {
          total_weeks: round(report.totalWeeks),
          first: report.first && key(report.first),
          last: report.last && key(report.last),
          findings: lastFindings,
        };
      }
      case "evidence_checklist":
        return { documents: EVIDENCE };
      case "draft_correction_request": {
        const { finding_ids } = DraftArgs.parse(call.args);
        const chosen = lastFindings.filter((f) => finding_ids.includes(f.id as number));
        if (chosen.length === 0)
          return { error: "Unknown finding ids. Call analyze_history first." };
        return { letter: correctionLetter(chosen) };
      }
      default:
        return { error: `Unknown tool ${call.name}` };
    }
  };

  for (let step = 0; step < maxSteps; step++) {
    const result = await llm.generate({ system: SYSTEM, messages, tools: TOOLS, temperature: 0.2 });
    messages.push({
      role: "model",
      text: result.text,
      toolCalls: result.toolCalls,
      raw: result.raw,
    });

    if (result.toolCalls.length > 0) {
      const results: ToolResult[] = result.toolCalls.map((call) => {
        let output: unknown;
        try {
          output = execute(call);
        } catch (error) {
          output = { error: error instanceof Error ? error.message : String(error) };
        }
        numbersIn(output, grounded);
        steps.push({ tool: call.name, args: call.args, output });
        return { call, output };
      });
      messages.push({ role: "tool", results });
      continue;
    }

    const ungrounded = ungroundedNumbers(result.text, grounded);
    if (ungrounded.length > 0 && !retriedGrounding) {
      retriedGrounding = true;
      messages.push({
        role: "user",
        text: `These numbers do not come from any tool result: ${ungrounded.join(", ")}. Rewrite the answer using only numbers returned by the tools.`,
      });
      continue;
    }
    return { answer: result.text, steps, grounded: ungrounded.length === 0, ungrounded };
  }
  throw new Error(`agent did not finish in ${String(maxSteps)} steps`);
}
