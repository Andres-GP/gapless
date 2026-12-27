"use client";

import { redact, restore } from "@gapless/ai/browser";
import { analyze, type Contribution, type DeclaredJob, type Finding } from "@gapless/core";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Lock, ShieldCheck, Sparkles } from "lucide-react";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { span, weeksLabel } from "@/lib/format";
import { buildGrid } from "@/lib/grid";
import { parseRecord } from "@/lib/parse";
import { SAMPLE_CONTRIBUTIONS, SAMPLE_DECLARED } from "@/lib/sample";
import { LIMITS, fromWire, type ExtractResponse } from "@/lib/wire";
import { Intake } from "./intake";
import { Results } from "./results";
import { Review } from "./review";
import { Button } from "./ui";

const Ribbon = dynamic(() => import("./ribbon").then((m) => m.Ribbon), { ssr: false });

type State =
  | { phase: "intake" }
  | { phase: "review"; redacted: string; vault: ReadonlyMap<string, string>; reason: string }
  | { phase: "done"; contributions: readonly Contribution[]; source: string; note?: string };

const SAMPLE_REPORT = analyze(SAMPLE_CONTRIBUTIONS, { declaredJobs: SAMPLE_DECLARED });
const SAMPLE_CELLS = buildGrid(SAMPLE_REPORT).flat();
const SAMPLE_GAP = SAMPLE_REPORT.findings.find(
  (f): f is Extract<Finding, { kind: "gap" }> => f.kind === "gap",
);
const SAMPLE_SHORT = SAMPLE_REPORT.findings.find(
  (f): f is Extract<Finding, { kind: "partial-month" }> => f.kind === "partial-month",
);

export function App({ aiEnabled }: { aiEnabled: boolean }) {
  const [state, setState] = useState<State>({ phase: "intake" });
  const [declared, setDeclared] = useState<readonly DeclaredJob[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const start = useRef<HTMLElement>(null);
  const results = useRef<HTMLDivElement>(null);

  // /?ejemplo opens straight on the sample, for demos and links.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("ejemplo")) {
      setDeclared(SAMPLE_DECLARED);
      setState({ phase: "done", contributions: SAMPLE_CONTRIBUTIONS, source: "ejemplo" });
      setTimeout(() => results.current?.scrollIntoView({ block: "start" }), 300);
    }
  }, []);

  const step = state.phase === "intake" ? 1 : state.phase === "review" ? 2 : 3;
  const yourCells = useMemo(
    () =>
      state.phase === "done"
        ? buildGrid(analyze(state.contributions, { declaredJobs: declared })).flat()
        : null,
    [state, declared],
  );

  function finish(
    contributions: readonly Contribution[],
    source: string,
    jobs: readonly DeclaredJob[] = [],
    note?: string,
  ) {
    setDeclared(jobs);
    setState({ phase: "done", contributions, source, ...(note ? { note } : {}) });
    setTimeout(() => results.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  }

  function showSample() {
    finish(SAMPLE_CONTRIBUTIONS, "ejemplo", SAMPLE_DECLARED);
  }

  function reset() {
    setState({ phase: "intake" });
    setDeclared([]);
    setError(null);
    start.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function onText(text: string, known: string[]) {
    setError(null);
    const parsed = parseRecord(text);
    if (parsed.contributions.length > 0 && parsed.matchesTotal !== false) {
      finish(
        parsed.contributions,
        "tu documento, leído en tu navegador",
        [],
        parsed.matchesTotal === null
          ? "Tu documento no trae un total para comparar, revisa con calma."
          : Math.abs((parsed.statedWeeks ?? 0) - parsed.extractedWeeks) <= 0.5
            ? `Cuadra con el total de tu documento: ${weeksLabel(parsed.statedWeeks ?? 0)} semanas.`
            : `Tu documento dice ${weeksLabel(parsed.statedWeeks ?? 0)} semanas y leímos ${weeksLabel(parsed.extractedWeeks)}. Es una diferencia pequeña, común cuando hubo dos empleos a la vez antes de 1995.`,
      );
      return;
    }
    const { text: redacted, vault } = redact(text, { known });
    setState({
      phase: "review",
      redacted,
      vault,
      reason:
        parsed.contributions.length > 0
          ? `Leímos ${String(parsed.contributions.length)} filas, pero suman ${parsed.extractedWeeks.toFixed(2)} semanas y tu documento dice ${String(parsed.statedWeeks)}. Algo se nos escapó.`
          : "No reconocimos el formato de la tabla de tu documento.",
    });
  }

  async function sendToAi() {
    if (state.phase !== "review") return;
    if (state.redacted.length > LIMITS.textChars) {
      setError("El texto es demasiado largo. Pega solo la tabla de semanas cotizadas.");
      return;
    }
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
        ...(w.employerId ? { employerId: restore(w.employerId, state.vault) } : {}),
        source: "ia",
      }));
      const check =
        body.check.passed === null
          ? "Tu documento no trae un total para comparar, revisa con calma."
          : body.check.passed
            ? `Cuadra con el total de tu documento (${weeksLabel(body.check.extractedWeeks)} semanas).`
            : "No cuadra con el total de tu documento: revisa con cuidado.";
      finish(contributions, `IA (${body.trace.model})`, [], check);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Algo salió mal. Intenta otra vez.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {/* Hero */}
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pt-12 pb-8 sm:pt-20 lg:grid-cols-[1.05fr_1fr] lg:gap-8">
        <div>
          <h1 className="text-[44px] leading-[1.02] font-semibold tracking-[-0.04em] text-balance sm:text-[64px]">
            Que no se te pierda <span className="marker">ni una semana</span> de pensión.
          </h1>
          <p className="mt-6 max-w-lg text-lg leading-relaxed text-pretty text-ink-2">
            Sube tu historia laboral de Colpensiones o de tu fondo privado (Porvenir, Protección,
            Colfondos o Skandia) y mira qué meses trabajaste y no te aparecen, cuánto te atrasan la
            pensión y la carta para reclamarlos. Gratis y sin registrarte.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button
              size="lg"
              onClick={() => start.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
            >
              Revisar mi historia
            </Button>
            <Button size="lg" variant="secondary" onClick={showSample}>
              Ver un ejemplo
            </Button>
          </div>
          <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink-2">
            {[
              { icon: <Lock />, text: "Tu PDF no se sube" },
              { icon: <ShieldCheck />, text: "Cifras verificadas" },
              { icon: <Sparkles />, text: "Código abierto" },
            ].map(({ icon, text }) => (
              <li key={text} className="flex items-center gap-1.5 [&>svg]:h-4 [&>svg]:w-4">
                {icon}
                {text}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative">
          <div className="relative overflow-hidden rounded-[28px] bg-surface shadow-[var(--shadow-lift)] ring-1 ring-line">
            <div className="flex items-center justify-between border-b border-line px-5 py-3.5 text-sm">
              <span className="font-medium">
                {yourCells ? "Tu historia" : "Historia de ejemplo"}
              </span>
              <span className="text-ink-3">mes a mes, por año</span>
            </div>
            <div className="h-[300px] sm:h-[360px]">
              <Ribbon cells={yourCells ?? SAMPLE_CELLS} />
            </div>
          </div>
          {!yourCells && SAMPLE_GAP && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.6 }}
              className="absolute -bottom-5 left-4 max-w-[250px] -rotate-1 rounded-2xl bg-surface p-3.5 text-sm shadow-[var(--shadow-lift)] ring-1 ring-line sm:-left-6"
            >
              <p className="flex items-center gap-2 font-medium">
                <span className="h-2.5 w-2.5 rounded-full bg-gap" />
                Faltan {span(SAMPLE_GAP.from, SAMPLE_GAP.to)}
              </p>
              <p className="mt-0.5 text-ink-2">
                {weeksLabel(SAMPLE_GAP.weeksAtStake)} semanas que puedes reclamar
              </p>
            </motion.div>
          )}
          {!yourCells && SAMPLE_SHORT && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.9 }}
              className="absolute top-16 -right-2 hidden rotate-2 rounded-2xl bg-surface p-3.5 text-sm shadow-[var(--shadow-lift)] ring-1 ring-line sm:block lg:-right-6"
            >
              <p className="flex items-center gap-2 font-medium">
                <span className="h-2.5 w-2.5 rounded-full bg-short" />
                {String(SAMPLE_SHORT.days)} de 30 días
              </p>
              <p className="mt-0.5 text-ink-2">un mes que quedó a medias</p>
            </motion.div>
          )}
        </div>
      </section>

      {/* Start */}
      <section ref={start} id="empezar" className="mx-auto max-w-6xl scroll-mt-20 px-5 pt-20">
        <div className="mx-auto max-w-2xl">
          <Stepper step={step} />
          <div className="mt-6">
            <AnimatePresence mode="wait">
              {state.phase === "review" ? (
                <motion.div
                  key="review"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                >
                  <Review
                    redacted={state.redacted}
                    tokens={state.vault.size}
                    reason={state.reason}
                    aiEnabled={aiEnabled}
                    busy={busy}
                    onSend={() => void sendToAi()}
                    onCancel={reset}
                  />
                </motion.div>
              ) : state.phase === "intake" ? (
                <motion.div
                  key="intake"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                >
                  <Intake busy={busy} onText={onText} onSample={showSample} />
                </motion.div>
              ) : (
                <motion.div
                  key="done"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-ok-soft px-5 py-4 text-sm"
                >
                  <span className="flex items-center gap-2 font-medium text-ok">
                    <Check className="h-4 w-4" />
                    {state.source === "ejemplo"
                      ? "Estás viendo una historia de ejemplo."
                      : `Listo. Leímos ${String(state.contributions.length)} filas de ${state.source}.`}
                  </span>
                  <Button size="sm" variant="secondary" onClick={reset}>
                    {state.source === "ejemplo" ? "Revisar la mía" : "Revisar otra"}
                  </Button>
                </motion.div>
              )}
            </AnimatePresence>
            {error && (
              <p role="alert" className="mt-3 rounded-xl bg-gap-soft px-4 py-3 text-sm text-gap">
                {error}
              </p>
            )}
          </div>
        </div>
      </section>

      <div ref={results} className="mx-auto max-w-6xl scroll-mt-20 px-5">
        {state.phase === "done" && (
          <div className="pt-10">
            <Results
              key={state.source + String(state.contributions.length)}
              contributions={state.contributions}
              declared={declared}
              onDeclared={setDeclared}
              note={state.note}
              aiEnabled={aiEnabled}
              example={state.source === "ejemplo"}
            />
          </div>
        )}
      </div>
    </>
  );
}

function Stepper({ step }: { step: number }) {
  const steps = ["Sube tu historia", "Revisa", "Reclama"];
  return (
    <ol className="flex items-center gap-2 text-sm">
      {steps.map((label, i) => {
        const n = i + 1;
        const done = n < step;
        const active = n === step;
        return (
          <li key={label} className="flex flex-1 items-center gap-2">
            <span
              className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-semibold transition ${
                done
                  ? "bg-ok text-on-brand"
                  : active
                    ? "bg-brand text-on-brand"
                    : "bg-surface text-ink-3 ring-1 ring-ink-4"
              }`}
            >
              {done ? <Check className="h-3.5 w-3.5" /> : n}
            </span>
            <span className={active ? "font-medium" : "text-ink-3"}>{label}</span>
            {n < steps.length && (
              <span className={`mx-1 h-px flex-1 ${done ? "bg-ok/50" : "bg-ink-4"}`} aria-hidden />
            )}
          </li>
        );
      })}
    </ol>
  );
}
