"use client";

import type { Contribution } from "@gapless/core";
import { useState } from "react";
import { toWire, type AssistResponse } from "@/lib/wire";
import { Badge, Button, Card, Eyebrow } from "./ui";

const SUGGESTIONS = [
  "¿Qué es lo más urgente de corregir?",
  "Trabajé en Constructora Sabana de febrero a agosto de 2018, ¿aparece?",
  "Redáctame la carta para el hueco más grave",
];

const TOOL_LABEL: Record<string, string> = {
  analyze_history: "Analizó tu historia",
  evidence_checklist: "Revisó qué documentos sirven",
  draft_correction_request: "Redactó la carta",
};

/**
 * A tool-using agent on the server. It sees employers, months and days, not the
 * document, and every number it writes is checked against the tools' output.
 */
export function Assistant({
  contributions,
  onLetter,
}: {
  contributions: readonly Contribution[];
  onLetter: (l: string) => void;
}) {
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<AssistResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function ask(q: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/assist", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ contributions: contributions.map(toWire), question: q }),
      });
      const body = (await res.json()) as AssistResponse | { error: string };
      if ("error" in body) throw new Error(body.error);
      setResult(body);
      if (body.letter) onLetter(body.letter);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Algo salió mal.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Eyebrow>Pregúntale a la IA</Eyebrow>
        <Badge tone="ink">Gemini · gratis</Badge>
      </div>
      <p className="mt-2 text-sm text-ink-2">
        Explica tus hallazgos, revisa empleos que recuerdes y redacta la carta. Solo ve empleadores,
        meses y días: nunca tu PDF.
      </p>
      <form
        className="mt-4 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (question.trim()) void ask(question.trim());
        }}
      >
        <input
          value={question}
          onChange={(e) => {
            setQuestion(e.target.value);
          }}
          maxLength={1000}
          placeholder="Escribe tu pregunta"
          className="min-w-0 grow rounded-full border border-ink-4 bg-paper px-4 py-2.5 text-sm focus:border-ink focus:outline-none"
        />
        <Button type="submit" disabled={busy || question.trim().length < 2}>
          {busy ? "Pensando…" : "Preguntar"}
        </Button>
      </form>
      <div className="mt-3 flex flex-wrap gap-2">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            disabled={busy}
            onClick={() => {
              setQuestion(s);
              void ask(s);
            }}
            className="rounded-full border border-line px-3 py-1 text-xs text-ink-2 transition hover:border-ink hover:text-ink disabled:opacity-40"
          >
            {s}
          </button>
        ))}
      </div>

      {error && (
        <p role="alert" className="mt-4 text-sm text-gap">
          {error}
        </p>
      )}

      {result && (
        <div className="mt-5 space-y-4" aria-live="polite">
          <ol className="flex flex-wrap gap-2 font-mono text-[11px] text-ink-3">
            {result.steps.map((s, i) => (
              <li key={i} className="rounded-md bg-paper-2 px-2 py-1">
                {String(i + 1)}. {TOOL_LABEL[s.tool] ?? s.tool}
              </li>
            ))}
          </ol>
          <div className="whitespace-pre-wrap text-[15px] leading-relaxed">{result.answer}</div>
          <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
            {result.grounded ? (
              <Badge tone="ok">✓ Cada cifra viene del motor de cálculo</Badge>
            ) : (
              <Badge tone="gap">Ojo: cifras sin verificar ({result.ungrounded.join(", ")})</Badge>
            )}
            <span className="font-mono text-[11px] text-ink-3 tabular">
              {result.trace.model} · {String(result.trace.calls)} llamadas ·{" "}
              {String(result.trace.inputTokens + result.trace.outputTokens)} tokens ·{" "}
              {(result.trace.latencyMs / 1000).toFixed(1)} s · ${result.trace.costUsd.toFixed(2)}
            </span>
          </div>
        </div>
      )}
    </Card>
  );
}
