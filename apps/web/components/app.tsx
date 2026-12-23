"use client";

import { redact, restore } from "@gapless/ai/browser";
import { analyze, type Contribution, type DeclaredJob } from "@gapless/core";
import { AnimatePresence, motion } from "framer-motion";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { buildGrid } from "@/lib/grid";
import { parseRecord } from "@/lib/parse";
import { SAMPLE_CONTRIBUTIONS, SAMPLE_DECLARED } from "@/lib/sample";
import { fromWire, type ExtractResponse } from "@/lib/wire";
import { Intake } from "./intake";
import { Results } from "./results";
import { Review } from "./review";
import { Badge } from "./ui";

const Ribbon = dynamic(() => import("./ribbon").then((m) => m.Ribbon), { ssr: false });

type State =
  | { phase: "intake" }
  | { phase: "review"; redacted: string; vault: ReadonlyMap<string, string>; reason: string }
  | { phase: "done"; contributions: readonly Contribution[]; source: string; note?: string };

export function App({ aiEnabled }: { aiEnabled: boolean }) {
  const [state, setState] = useState<State>({ phase: "intake" });
  const [declared, setDeclared] = useState<readonly DeclaredJob[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const results = useRef<HTMLDivElement>(null);

  // /?ejemplo opens straight on the sample, for demos and links.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("ejemplo")) {
      setDeclared(SAMPLE_DECLARED);
      setState({ phase: "done", contributions: SAMPLE_CONTRIBUTIONS, source: "ejemplo ficticio" });
    }
  }, []);

  const shown = state.phase === "done" ? state.contributions : SAMPLE_CONTRIBUTIONS;
  const cells = useMemo(
    () =>
      buildGrid(
        analyze(shown, { declaredJobs: state.phase === "done" ? declared : SAMPLE_DECLARED }),
      ).flat(),
    [shown, declared, state.phase],
  );

  function finish(
    contributions: readonly Contribution[],
    source: string,
    jobs: readonly DeclaredJob[] = [],
    note?: string,
  ) {
    setDeclared(jobs);
    setState({ phase: "done", contributions, source, ...(note ? { note } : {}) });
    setTimeout(() => results.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  }

  function onText(text: string, known: string[]) {
    setError(null);
    const parsed = parseRecord(text);
    if (parsed.contributions.length > 0 && parsed.matchesTotal !== false) {
      finish(parsed.contributions, "lector de tablas (sin IA)");
      return;
    }
    const { text: redacted, vault } = redact(text, { known });
    setState({
      phase: "review",
      redacted,
      vault,
      reason:
        parsed.contributions.length > 0
          ? `Leímos ${String(parsed.contributions.length)} filas, pero suman ${parsed.extractedWeeks.toFixed(2)} semanas y el documento dice ${String(parsed.statedWeeks)}. Algo se nos escapó.`
          : "No reconocimos el formato de la tabla.",
    });
  }

  async function sendToAi() {
    if (state.phase !== "review") return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/extract", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text: state.redacted }),
      });
      const body = (await res.json()) as ExtractResponse | { error: string };
      if ("error" in body) throw new Error(body.error);
      const contributions = body.contributions.map((w) => ({
        ...fromWire(w),
        employer: restore(w.employer, state.vault),
        source: "ia",
      }));
      const check =
        body.check.passed === null
          ? "El documento no trae total para comparar."
          : body.check.passed
            ? `Cuadra con el total del documento (${body.check.extractedWeeks.toFixed(2)} semanas).`
            : `No cuadra con el total del documento: revisa con cuidado.`;
      finish(
        contributions,
        `IA · ${body.trace.model}`,
        [],
        `${check} ${String(body.trace.calls)} llamada(s), ${(body.trace.latencyMs / 1000).toFixed(1)} s.`,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Algo salió mal.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <section className="relative">
        <div className="pointer-events-none absolute inset-x-0 top-0 -z-0 h-[420px] sm:h-[520px]">
          <Ribbon cells={cells} />
        </div>
        <div className="relative mx-auto max-w-6xl px-5 pt-[360px] sm:pt-[460px]">
          <div className="mx-auto max-w-2xl text-center">
            <Badge tone="gap">La reforma pensional empieza el 1 de abril de 2027</Badge>
            <h1 className="mt-5 text-4xl font-semibold tracking-[-0.035em] text-balance sm:text-6xl">
              Encuentra las semanas que le faltan a tu historia laboral
            </h1>
            <p className="mx-auto mt-5 max-w-xl text-lg text-pretty text-ink-2">
              Sube el PDF de Colpensiones y en segundos ves cada hueco, cada mes incompleto y la
              carta para reclamarlos. En tu navegador, gratis.
            </p>
          </div>
          <div className="mx-auto mt-10 max-w-2xl">
            <AnimatePresence mode="wait">
              {state.phase === "review" ? (
                <motion.div
                  key="review"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                >
                  <Review
                    redacted={state.redacted}
                    tokens={state.vault.size}
                    reason={state.reason}
                    aiEnabled={aiEnabled}
                    busy={busy}
                    onSend={() => void sendToAi()}
                    onCancel={() => {
                      setState({ phase: "intake" });
                    }}
                  />
                </motion.div>
              ) : (
                <motion.div
                  key="intake"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                >
                  <Intake
                    busy={busy}
                    onText={onText}
                    onSample={() => {
                      finish(SAMPLE_CONTRIBUTIONS, "ejemplo ficticio", SAMPLE_DECLARED);
                    }}
                  />
                </motion.div>
              )}
            </AnimatePresence>
            {error && (
              <p role="alert" className="mt-3 text-center text-sm text-gap">
                {error}
              </p>
            )}
          </div>
        </div>
      </section>

      <div ref={results} className="mx-auto max-w-6xl scroll-mt-6 px-5 pt-16">
        {state.phase === "done" && (
          <>
            {state.note && (
              <p className="mb-4 text-center font-mono text-xs text-ink-3">{state.note}</p>
            )}
            <Results
              key={state.source + String(state.contributions.length)}
              contributions={state.contributions}
              declared={declared}
              onDeclared={setDeclared}
              source={state.source}
              aiEnabled={aiEnabled}
            />
          </>
        )}
      </div>
    </>
  );
}
