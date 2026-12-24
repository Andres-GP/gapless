import { runAgent, Tracer } from "@gapless/ai";
import { NextResponse } from "next/server";
import { getLlm, traceInfo } from "@/lib/server/llm";
import { observe } from "@/lib/server/observe";
import { RateLimiter } from "@/lib/server/rate-limit";
import { fail, providerError, readBody } from "@/lib/server/route";
import { AssistRequest, fromWire, type AssistResponse } from "@/lib/wire";

export const maxDuration = 60;

const limiter = new RateLimiter(20, 60 * 60 * 1000);

/**
 * The assistant only sees employers, months and days, never the document. It
 * answers through deterministic tools, and the response says whether every
 * number in the answer came from one of them.
 */
export async function POST(request: Request) {
  const llm = getLlm();
  if (!llm) return fail(503, "El asistente no está configurado en este servidor.");
  const body = await readBody(request, AssistRequest, limiter);
  if ("response" in body) return body.response;

  const tracer = new Tracer();
  const startedAt = Date.now();
  try {
    const result = await runAgent(
      tracer.wrap(llm, "assist"),
      body.data.contributions.map(fromWire),
      body.data.question,
      { maxSteps: 6 },
    );
    const drafted = result.steps.findLast((s) => s.tool === "draft_correction_request");
    const output = drafted?.output as { letter?: unknown } | undefined;
    observe({
      name: "gapless.assist",
      spans: tracer.spans,
      steps: result.steps,
      startedAt,
      metadata: {
        grounded: result.grounded,
        ungrounded: result.ungrounded.length,
        letter: drafted !== undefined,
      },
      scores: [{ name: "grounded", value: result.grounded ? 1 : 0 }],
    });
    return NextResponse.json<AssistResponse>({
      answer: result.answer,
      steps: result.steps.map((s) => ({ tool: s.tool, args: s.args })),
      grounded: result.grounded,
      ungrounded: result.ungrounded,
      letter: typeof output?.letter === "string" ? output.letter : null,
      trace: traceInfo(llm, tracer),
    });
  } catch (error) {
    observe({ name: "gapless.assist", spans: tracer.spans, startedAt, tags: ["error"] });
    return providerError(error);
  }
}
