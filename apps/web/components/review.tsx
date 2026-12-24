"use client";

import { EyeOff, LoaderCircle, Sparkles } from "lucide-react";
import { Button, Card } from "./ui";

/** Shows exactly what would leave the browser, before anything does. */
export function Review({
  redacted,
  tokens,
  reason,
  aiEnabled,
  busy,
  onSend,
  onCancel,
}: {
  redacted: string;
  tokens: number;
  reason: string;
  aiEnabled: boolean;
  busy: boolean;
  onSend: () => void;
  onCancel: () => void;
}) {
  const preview = redacted.length > 4000 ? `${redacted.slice(0, 4000)}\n…` : redacted;
  return (
    <Card>
      <p className="text-lg font-semibold tracking-tight">Necesitamos una mano extra</p>
      <p className="mt-1 text-[15px] text-ink-2">{reason}</p>

      <div className="mt-5 rounded-2xl bg-brand-soft/60 p-4 text-sm">
        <p className="flex items-center gap-2 font-medium text-brand-ink">
          <EyeOff className="h-4 w-4" />
          Antes de usar IA, tapamos {String(tokens)} datos personales
        </p>
        <p className="mt-1 text-ink-2">
          Cédula, nombre, correo, teléfono y salarios se reemplazan en tu navegador. Abajo ves
          exactamente lo que se enviaría, nada más.
        </p>
      </div>

      <pre className="mt-4 max-h-64 overflow-auto rounded-2xl bg-cream p-4 font-mono text-[11px] leading-relaxed whitespace-pre-wrap text-ink-2">
        {preview.split(/(\[[A-Z]+_\d+\])/g).map((part, i) =>
          /^\[[A-Z]+_\d+\]$/.test(part) ? (
            <mark key={i} className="rounded bg-ink px-1 text-white">
              {part}
            </mark>
          ) : (
            part
          ),
        )}
      </pre>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <Button disabled={!aiEnabled || busy} onClick={onSend}>
          {busy ? <LoaderCircle className="animate-spin" /> : <Sparkles />}
          {busy ? "Leyendo, puede tardar un minuto…" : "Sí, leer con IA"}
        </Button>
        <Button variant="quiet" disabled={busy} onClick={onCancel}>
          No, volver
        </Button>
      </div>
      {!aiEnabled && (
        <p className="mt-3 text-sm text-ink-3">
          La IA no está activada en este servidor por ahora.
        </p>
      )}
      <p className="mt-4 border-t border-line pt-4 text-xs leading-relaxed text-ink-3">
        Usamos el plan gratuito de Gemini. No guardamos nada, pero Google puede usar lo que se envía
        para mejorar sus modelos. Por eso tus datos personales nunca salen.
      </p>
    </Card>
  );
}
