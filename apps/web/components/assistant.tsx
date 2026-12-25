"use client";

import type { Contribution } from "@gapless/core";
import { ArrowUp, BadgeCheck, CircleAlert, LoaderCircle, MessageCircle } from "lucide-react";
import { useState } from "react";
import { toWire, type AssistResponse } from "@/lib/wire";
import { Rich } from "./rich";
import { Card, CardTitle } from "./ui";

const SUGGESTIONS = [
  "¿Qué es lo más urgente de corregir?",
  "Trabajé en Constructora Sabana de febrero a agosto de 2018, ¿aparece?",
  "Redáctame la carta para el hueco más grave",
];

const TOOL_LABEL: Record<string, string> = {
  analyze_history: "Revisó tu historia",
  evidence_checklist: "Miró qué soportes sirven",
  draft_correction_request: "Redactó la carta",
};

interface Turn {
  question: string;
  result?: AssistResponse;
  error?: string;
}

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
  const [turns, setTurns] = useState<Turn[]>([]);

  async function ask(q: string) {
    setBusy(true);
    setQuestion("");
    setTurns((t) => [...t, { question: q }]);
    let turn: Turn;
    try {
      const res = await fetch("/api/assist", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ contributions: contributions.map(toWire), question: q }),
      });
      const body = (await res.json()) as AssistResponse | { error: string };
      if ("error" in body) throw new Error(body.error);
      turn = { question: q, result: body };
      if (body.letter) onLetter(body.letter);
    } catch (e) {
      turn = { question: q, error: e instanceof Error ? e.message : "Algo salió mal." };
    }
    setTurns((t) => [...t.slice(0, -1), turn]);
    setBusy(false);
  }

  return (
    <Card>
      <CardTitle icon={<MessageCircle />}>¿Dudas? Pregúntale al asistente</CardTitle>
      <p className="mt-2 text-sm text-ink-2">
        Te explica lo que encontramos, revisa trabajos que recuerdes y te redacta la carta. Solo ve
        empleadores, meses y días, nunca tu PDF.
      </p>

      {turns.length > 0 && (
        <div className="mt-6 space-y-5" aria-live="polite">
          {turns.map((t, i) => (
            <div key={i} className="space-y-3">
              <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-brand px-4 py-2.5 text-[15px] text-on-brand">
                {t.question}
              </p>
              {t.error ? (
                <p className="flex w-fit max-w-[85%] items-start gap-2 rounded-2xl rounded-bl-md bg-gap-soft px-4 py-3 text-sm text-gap">
                  <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
                  {t.error}
                </p>
              ) : t.result ? (
                <div className="max-w-[92%] rounded-2xl rounded-bl-md bg-cream px-4 py-3.5">
                  <p className="text-xs text-ink-3">
                    {t.result.steps.map((s) => TOOL_LABEL[s.tool] ?? s.tool).join(" · ")}
                  </p>
                  <div className="mt-2 text-[15px] leading-relaxed whitespace-pre-wrap">
                    <Rich text={t.result.answer} />
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line pt-2.5 text-xs">
                    {t.result.grounded ? (
                      <span className="flex items-center gap-1 font-medium text-ok">
                        <BadgeCheck className="h-3.5 w-3.5" />
                        Cifras verificadas con tu historia
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 font-medium text-gap">
                        <CircleAlert className="h-3.5 w-3.5" />
                        Ojo, revisa estas cifras: {t.result.ungrounded.join(", ")}
                      </span>
                    )}
                    <span
                      className="text-ink-3 tabular"
                      title={`${String(t.result.trace.calls)} llamadas al modelo · ${String(t.result.trace.inputTokens + t.result.trace.outputTokens)} tokens · ${t.result.trace.model}`}
                    >
                      {(t.result.trace.latencyMs / 1000).toFixed(1)} s · $
                      {t.result.trace.costUsd.toFixed(2)}
                    </span>
                  </div>
                </div>
              ) : (
                <p className="flex w-fit items-center gap-2 rounded-2xl rounded-bl-md bg-cream px-4 py-3 text-sm text-ink-2">
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                  Revisando tu historia…
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      {turns.length === 0 && (
        <div className="mt-5 flex flex-wrap gap-2">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              disabled={busy}
              onClick={() => void ask(s)}
              className="rounded-full bg-cream px-3.5 py-1.5 text-sm text-ink-2 transition hover:bg-cream-2 hover:text-ink disabled:opacity-40"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      <form
        className="mt-5 flex items-center gap-2 rounded-2xl bg-surface p-1.5 pl-4 ring-1 ring-ink-4 focus-within:ring-2 focus-within:ring-brand"
        onSubmit={(e) => {
          e.preventDefault();
          if (question.trim().length >= 2 && !busy) void ask(question.trim());
        }}
      >
        <input
          value={question}
          onChange={(e) => {
            setQuestion(e.target.value);
          }}
          maxLength={1000}
          placeholder="Escribe tu pregunta…"
          aria-label="Tu pregunta"
          className="min-w-0 grow bg-transparent text-[15px] placeholder:text-ink-3 focus:outline-none"
        />
        <button
          type="submit"
          aria-label="Preguntar"
          disabled={busy || question.trim().length < 2}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand text-on-brand transition hover:bg-brand-ink disabled:opacity-40"
        >
          {busy ? (
            <LoaderCircle className="h-4 w-4 animate-spin" />
          ) : (
            <ArrowUp className="h-4 w-4" />
          )}
        </button>
      </form>
    </Card>
  );
}
