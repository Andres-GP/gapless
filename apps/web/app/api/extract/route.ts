import { extractContributions, Tracer } from "@gapless/ai";
import { NextResponse } from "next/server";
import { getLlm, traceInfo } from "@/lib/server/llm";
import { RateLimiter } from "@/lib/server/rate-limit";
import { fail, providerError, readBody } from "@/lib/server/route";
import { ExtractRequest, toWire, type ExtractResponse } from "@/lib/wire";

export const maxDuration = 60;

const limiter = new RateLimiter(6, 60 * 60 * 1000);

/**
 * Read a pension record with the model. The browser already removed personal
 * data; the AI layer redacts again before the call, as defense in depth.
 * Nothing is stored or logged.
 */
export async function POST(request: Request) {
  const llm = getLlm();
  if (!llm) return fail(503, "La lectura con IA no está configurada en este servidor.");
  const body = await readBody(request, ExtractRequest, limiter);
  if ("response" in body) return body.response;

  const tracer = new Tracer();
  try {
    const result = await extractContributions(tracer.wrap(llm, "extract"), body.data.text);
    if (result.contributions.length === 0)
      return fail(422, "No encontramos periodos cotizados en ese texto.");
    return NextResponse.json<ExtractResponse>({
      contributions: result.contributions.map(toWire),
      attempts: result.attempts,
      check: result.check,
      trace: traceInfo(llm, tracer),
    });
  } catch (error) {
    return providerError(error);
  }
}
