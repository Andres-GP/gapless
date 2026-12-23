import "server-only";
import { NextResponse } from "next/server";
import type { z } from "zod";
import type { ApiError } from "@/lib/wire";
import { clientKey, type RateLimiter } from "./rate-limit";

export function fail(status: number, error: string, headers?: HeadersInit): NextResponse<ApiError> {
  return NextResponse.json({ error }, { status, ...(headers ? { headers } : {}) });
}

/** Rate-limit, then parse and validate the JSON body. Returns the data or a ready error response. */
export async function readBody<T extends z.ZodType>(
  request: Request,
  schema: T,
  limiter: RateLimiter,
): Promise<{ data: z.infer<T> } | { response: NextResponse<ApiError> }> {
  const wait = limiter.hit(clientKey(request.headers));
  if (wait > 0) {
    return {
      response: fail(429, `Demasiadas solicitudes. Intenta en ${String(wait)} s.`, {
        "Retry-After": String(wait),
      }),
    };
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return { response: fail(400, "El cuerpo no es JSON válido.") };
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return { response: fail(400, "Solicitud inválida.") };
  return { data: parsed.data };
}

export function providerError(error: unknown): NextResponse<ApiError> {
  console.error("model call failed", error instanceof Error ? error.message : error);
  return fail(502, "El modelo no respondió. Intenta de nuevo en un minuto.");
}
