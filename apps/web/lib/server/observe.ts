import "server-only";
import { after } from "next/server";
import { exportTrace, langfuseConfig, type TraceExport } from "@gapless/ai";

const config = langfuseConfig(process.env);

/**
 * Sends the request's trace to the self-hosted Langfuse once the response is out.
 * Does nothing without LANGFUSE_* variables, and never fails the request.
 *
 * Gapless only ever sends counts, timings and tool names. No input, no output,
 * no tool arguments: those would carry a pension history.
 */
export function observe(trace: Omit<TraceExport, "service" | "input" | "output">): void {
  if (!config) return;
  const steps = trace.steps?.map((s) => ({ tool: s.tool }));
  after(async () => {
    const r = await exportTrace(config, {
      ...trace,
      ...(steps ? { steps } : {}),
      service: "gapless",
      tags: ["gapless", ...(trace.tags ?? [])],
    });
    if (!r.ok) console.warn("trace export skipped:", r.error);
  });
}
