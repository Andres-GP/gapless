"use client";

import { Button, Card, Eyebrow } from "./ui";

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
      <Eyebrow>Paso 2 · Revisa antes de enviar</Eyebrow>
      <p className="mt-3 text-[15px]">{reason}</p>
      <p className="mt-2 text-sm text-ink-2">
        Podemos leerlo con IA. Antes, tapamos en tu navegador cédula, correo, teléfono, salarios y
        tu nombre ({String(tokens)} datos reemplazados). Esto es <strong>exactamente</strong> lo que
        se enviaría:
      </p>
      <pre className="mt-4 max-h-72 overflow-auto rounded-xl bg-ink p-4 font-mono text-[11px] leading-relaxed whitespace-pre-wrap text-paper/90">
        {preview.split(/(\[[A-Z]+_\d+\])/g).map((part, i) =>
          /^\[[A-Z]+_\d+\]$/.test(part) ? (
            <mark key={i} className="rounded bg-gap px-1 text-paper">
              {part}
            </mark>
          ) : (
            part
          ),
        )}
      </pre>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button variant="alert" disabled={!aiEnabled || busy} onClick={onSend}>
          {busy ? "Leyendo con IA… (hasta un minuto)" : "Leer con IA"}
        </Button>
        <Button variant="ghost" disabled={busy} onClick={onCancel}>
          Cancelar
        </Button>
        {!aiEnabled && (
          <p className="text-xs text-ink-3">La IA no está configurada en este servidor.</p>
        )}
      </div>
      <p className="mt-3 text-xs text-ink-3">
        Usamos el plan gratuito de Gemini. No guardamos nada, pero Google puede usar lo enviado para
        mejorar sus modelos: por eso no enviamos tus datos personales.
      </p>
    </Card>
  );
}
