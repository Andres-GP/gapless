"use client";

import { ClipboardPaste, FileText, KeyRound, LoaderCircle, Upload, UserRound } from "lucide-react";
import { useRef, useState, type DragEvent } from "react";
import { PdfPasswordError, pdfToText } from "@/lib/pdf";
import { Button, Card, inputClass } from "./ui";

export interface IntakeProps {
  onText: (text: string, known: string[]) => void;
  onSample: () => void;
  busy: boolean;
}

/** PDF, pasted text or the sample. The PDF is read here, in the browser, and never uploaded. */
export function Intake({ onText, onSample, busy }: IntakeProps) {
  const input = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<"pdf" | "paste">("pdf");
  const [file, setFile] = useState<File | null>(null);
  const [password, setPassword] = useState("");
  const [needsPassword, setNeedsPassword] = useState<"missing" | "wrong" | null>(null);
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const known = () => [name, password].map((v) => v.trim()).filter(Boolean);

  async function read(f: File, pw?: string) {
    setError(null);
    setReading(true);
    try {
      const content = await pdfToText(await f.arrayBuffer(), pw);
      setNeedsPassword(null);
      if (content.trim().length < 20) {
        setError(
          "Este PDF parece una foto escaneada y no trae texto. Prueba copiando y pegando el texto, o pide la historia otra vez en línea.",
        );
        return;
      }
      onText(content, known());
    } catch (e) {
      if (e instanceof PdfPasswordError) setNeedsPassword(e.incorrect ? "wrong" : "missing");
      else setError("No pudimos abrir ese archivo. ¿Seguro que es el PDF de tu historia laboral?");
    } finally {
      setReading(false);
    }
  }

  function pick(f: File | undefined) {
    if (!f) return;
    setFile(f);
    setNeedsPassword(null);
    void read(f);
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    pick(e.dataTransfer.files[0]);
  }

  const working = busy || reading;

  return (
    <Card className="p-2! sm:p-2!">
      <div className="flex gap-1 rounded-2xl bg-cream p-1 text-sm" role="tablist">
        {(
          [
            ["pdf", "Subir PDF", <Upload key="u" />],
            ["paste", "Pegar texto", <ClipboardPaste key="p" />],
          ] as const
        ).map(([key, label, icon]) => (
          <button
            key={key}
            role="tab"
            type="button"
            aria-selected={mode === key}
            onClick={() => {
              setMode(key);
            }}
            className={`flex flex-1 items-center justify-center gap-2 rounded-xl py-2 font-medium transition [&>svg]:h-4 [&>svg]:w-4 ${
              mode === key ? "bg-surface shadow-sm" : "text-ink-2 hover:text-ink"
            }`}
          >
            {icon}
            {label}
          </button>
        ))}
      </div>

      <div className="p-4 sm:p-6">
        {mode === "pdf" ? (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => {
              setDragging(false);
            }}
            onDrop={onDrop}
            onClick={() => {
              if (!working) input.current?.click();
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                input.current?.click();
              }
            }}
            role="button"
            tabIndex={0}
            aria-label="Elegir el PDF de tu historia laboral"
            className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-12 text-center transition ${
              dragging
                ? "border-brand bg-brand-soft"
                : "border-ink-4 hover:border-brand/50 hover:bg-cream/60"
            }`}
          >
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-brand-soft text-brand">
              {reading ? (
                <LoaderCircle className="h-6 w-6 animate-spin" />
              ) : (
                <FileText className="h-6 w-6" />
              )}
            </span>
            <p className="mt-4 text-lg font-semibold tracking-tight">
              {reading ? "Leyendo tu historia…" : "Arrastra aquí tu PDF"}
            </p>
            <p className="mt-1 text-sm text-ink-2">
              o <span className="font-medium text-brand">búscalo en tu computador</span>. Se lee acá
              mismo, no se sube.
            </p>
            {file && !reading && (
              <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-cream px-3 py-1 text-xs text-ink-2">
                <FileText className="h-3.5 w-3.5" />
                {file.name}
              </p>
            )}
            <input
              ref={input}
              type="file"
              accept="application/pdf"
              className="sr-only"
              onChange={(e) => {
                pick(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </div>
        ) : (
          <div>
            <label htmlFor="paste" className="text-sm font-medium">
              Pega el texto de tu historia laboral
            </label>
            <p className="mt-0.5 text-sm text-ink-2">
              Abre el PDF, selecciona todo (Ctrl+A), copia y pégalo aquí.
            </p>
            <textarea
              id="paste"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
              }}
              rows={8}
              className={`${inputClass} mt-3 font-mono text-xs leading-relaxed`}
              placeholder="NIT   EMPLEADOR   PERIODO   DÍAS …"
            />
            <Button
              className="mt-3 w-full"
              disabled={working || text.trim().length < 20}
              onClick={() => {
                onText(text, known());
              }}
            >
              Revisar este texto
            </Button>
          </div>
        )}

        {needsPassword && file && (
          <form
            className="mt-4 rounded-2xl bg-short-soft p-4"
            onSubmit={(e) => {
              e.preventDefault();
              void read(file, password);
            }}
          >
            <label htmlFor="pw" className="flex items-center gap-2 text-sm font-medium">
              <KeyRound className="h-4 w-4" />
              {needsPassword === "wrong"
                ? "Esa clave no abrió el PDF. Intenta otra vez."
                : "Tu PDF tiene clave."}
            </label>
            <p className="mt-0.5 text-sm text-ink-2">
              Es tu número de cédula, sin puntos ni espacios. No la guardamos.
            </p>
            <div className="mt-3 flex gap-2">
              <input
                id="pw"
                type="password"
                inputMode="numeric"
                autoComplete="off"
                autoFocus
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                }}
                className={`${inputClass} font-mono`}
                placeholder="1020304050"
              />
              <Button type="submit" disabled={!password || reading}>
                {reading ? "Abriendo…" : "Abrir"}
              </Button>
            </div>
          </form>
        )}

        {error && (
          <p role="alert" className="mt-4 rounded-xl bg-gap-soft px-4 py-3 text-sm text-[#b6391d]">
            {error}
          </p>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm">
          <details className="group text-ink-2">
            <summary className="flex cursor-pointer items-center gap-1.5 select-none hover:text-ink">
              <UserRound className="h-4 w-4" />
              Tapar también mi nombre (opcional)
            </summary>
            <div className="mt-3 w-72 max-w-full">
              <input
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                }}
                autoComplete="off"
                placeholder="Tu nombre como sale en el PDF"
                className={inputClass}
              />
              <p className="mt-1.5 text-xs text-ink-3">
                Solo se usa en tu navegador, por si llegas a usar la IA.
              </p>
            </div>
          </details>
          <button
            type="button"
            onClick={onSample}
            disabled={working}
            className="font-medium text-brand hover:underline hover:underline-offset-4"
          >
            ¿No la tienes a mano? Mira un ejemplo
          </button>
        </div>
      </div>
    </Card>
  );
}
