"use client";

import { useRef, useState, type DragEvent } from "react";
import { PdfPasswordError, pdfToText } from "@/lib/pdf";
import { Button, Card, Eyebrow } from "./ui";

export interface IntakeProps {
  onText: (text: string, known: string[]) => void;
  onSample: () => void;
  busy: boolean;
}

/** PDF, pasted text or the sample. The PDF is read here, in the browser, and never uploaded. */
export function Intake({ onText, onSample, busy }: IntakeProps) {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [password, setPassword] = useState("");
  const [needsPassword, setNeedsPassword] = useState<"missing" | "wrong" | null>(null);
  const [paste, setPaste] = useState(false);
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
          "El PDF no tiene texto seleccionable (¿es una foto escaneada?). Prueba pegando el texto.",
        );
        return;
      }
      onText(content, known());
    } catch (e) {
      if (e instanceof PdfPasswordError) setNeedsPassword(e.incorrect ? "wrong" : "missing");
      else setError("No pudimos leer ese archivo. ¿Seguro que es un PDF?");
    } finally {
      setReading(false);
    }
  }

  function pick(f: File | undefined) {
    if (!f) return;
    setFile(f);
    void read(f);
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    pick(e.dataTransfer.files[0]);
  }

  const working = busy || reading;

  return (
    <Card className="relative">
      <Eyebrow>Paso 1 · Tu historia laboral</Eyebrow>
      {!paste ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => {
            setDragging(false);
          }}
          onDrop={onDrop}
          className={`mt-4 flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition ${dragging ? "border-gap bg-gap-soft" : "border-ink-4"}`}
        >
          <p className="text-lg font-medium tracking-tight">Suelta aquí el PDF de Colpensiones</p>
          <p className="mt-1 max-w-sm text-sm text-ink-2">
            Se lee en tu navegador. El archivo no se sube a ningún lado.
          </p>
          <input
            ref={input}
            type="file"
            accept="application/pdf"
            className="sr-only"
            onChange={(e) => {
              pick(e.target.files?.[0]);
            }}
          />
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Button disabled={working} onClick={() => input.current?.click()}>
              {reading ? "Leyendo…" : "Elegir PDF"}
            </Button>
            <Button variant="ghost" disabled={working} onClick={onSample}>
              Ver un ejemplo
            </Button>
          </div>
          {file && <p className="mt-3 font-mono text-xs text-ink-3">{file.name}</p>}
        </div>
      ) : (
        <div className="mt-4">
          <label htmlFor="paste" className="text-sm text-ink-2">
            Pega el texto de tu historia laboral
          </label>
          <textarea
            id="paste"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
            }}
            rows={8}
            className="mt-2 w-full rounded-xl border border-ink-4 bg-paper p-3 font-mono text-xs focus:border-ink focus:outline-none"
            placeholder="NIT | EMPLEADOR | PERIODO | DÍAS …"
          />
          <Button
            className="mt-3"
            disabled={working || text.trim().length < 20}
            onClick={() => {
              onText(text, known());
            }}
          >
            Analizar texto
          </Button>
        </div>
      )}

      {needsPassword && file && (
        <form
          className="mt-4 flex flex-wrap items-end gap-2 rounded-xl bg-paper-2 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            void read(file, password);
          }}
        >
          <label className="grow text-sm">
            <span className="text-ink-2">
              {needsPassword === "wrong"
                ? "Esa clave no abre el PDF. Es tu número de cédula, sin puntos."
                : "El PDF tiene clave: tu número de cédula, sin puntos ni espacios."}
            </span>
            <input
              type="password"
              inputMode="numeric"
              autoComplete="off"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
              }}
              className="mt-2 w-full rounded-lg border border-ink-4 bg-paper px-3 py-2 font-mono focus:border-ink focus:outline-none"
            />
          </label>
          <Button type="submit" disabled={!password || reading}>
            Abrir
          </Button>
        </form>
      )}

      <details className="mt-4 text-sm text-ink-2">
        <summary className="cursor-pointer select-none">
          Opcional: tu nombre, para taparlo si usas la IA
        </summary>
        <input
          value={name}
          onChange={(e) => {
            setName(e.target.value);
          }}
          autoComplete="off"
          placeholder="Nombre como aparece en el PDF"
          className="mt-2 w-full rounded-lg border border-ink-4 bg-paper px-3 py-2 focus:border-ink focus:outline-none"
        />
        <p className="mt-1 text-xs text-ink-3">
          Se usa solo en tu navegador para reemplazarlo antes de enviar texto. No se guarda.
        </p>
      </details>

      <button
        type="button"
        onClick={() => {
          setPaste(!paste);
        }}
        className="mt-3 text-xs text-ink-3 underline decoration-ink-4 underline-offset-4 hover:text-ink"
      >
        {paste ? "Mejor subir el PDF" : "¿Prefieres pegar el texto?"}
      </button>
      {error && (
        <p role="alert" className="mt-3 text-sm text-gap">
          {error}
        </p>
      )}
    </Card>
  );
}
