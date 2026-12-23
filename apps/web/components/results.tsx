"use client";

import { correctionLetter, describeFinding } from "@gapless/ai/browser";
import {
  EVIDENCE,
  analyze,
  correctionForm,
  ym,
  type Contribution,
  type DeclaredJob,
} from "@gapless/core";
import { motion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import { describe, SEVERITY_LABEL, span, weeksLabel } from "@/lib/format";
import { buildGrid } from "@/lib/grid";
import { Assistant } from "./assistant";
import { Timeline } from "./timeline";
import { Badge, Button, Card, Eyebrow } from "./ui";

export interface ResultsProps {
  contributions: readonly Contribution[];
  declared: readonly DeclaredJob[];
  onDeclared: (jobs: DeclaredJob[]) => void;
  source: string;
  aiEnabled: boolean;
}

function monthInput(value: string) {
  const [y, m] = value.split("-").map(Number);
  return ym(y ?? NaN, m ?? NaN);
}

export function Results({ contributions, declared, onDeclared, source, aiEnabled }: ResultsProps) {
  const report = useMemo(
    () => analyze(contributions, { declaredJobs: declared }),
    [contributions, declared],
  );
  const grid = useMemo(() => buildGrid(report), [report]);
  const [selected, setSelected] = useState<Set<number>>(
    () => new Set(report.findings.flatMap((f, i) => (f.severity === "high" ? [i] : []))),
  );
  const [aiLetter, setAiLetter] = useState<string | null>(null);
  // Finding ids shift when the user declares a job: start the selection over.
  useEffect(() => {
    setSelected(new Set(report.findings.flatMap((f, i) => (f.severity === "high" ? [i] : []))));
    setAiLetter(null);
  }, [report]);
  const [highlight, setHighlight] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);

  const atStake = report.findings.reduce(
    (s, f) => s + ("weeksAtStake" in f ? f.weeksAtStake : 0),
    0,
  );
  const letter = useMemo(() => {
    const chosen = report.findings.flatMap((f, i) =>
      selected.has(i) && f.kind !== "simultaneous" ? [describeFinding(f, i + 1)] : [],
    );
    return chosen.length ? correctionLetter(chosen) : null;
  }, [report, selected]);
  const shownLetter = aiLetter ?? letter;

  const toggle = (i: number) => {
    setAiLetter(null);
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  };

  return (
    <div className="space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="grid grid-cols-2 gap-3 sm:grid-cols-4"
      >
        {[
          ["Semanas cotizadas", weeksLabel(report.totalWeeks)],
          [
            "Periodo",
            report.first && report.last
              ? `${String(report.first.year)}–${String(report.last.year)}`
              : "—",
          ],
          ["Hallazgos", String(report.findings.length)],
          ["Semanas en juego", weeksLabel(atStake)],
        ].map(([label, value], i) => (
          <Card key={label} className={i === 3 && atStake > 0 ? "border-gap/40" : ""}>
            <p className="text-xs text-ink-3">{label}</p>
            <p
              className={`mt-1 text-2xl font-semibold tracking-tight tabular sm:text-3xl ${i === 3 && atStake > 0 ? "text-gap" : ""}`}
            >
              {value}
            </p>
          </Card>
        ))}
      </motion.div>

      <Card>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <Eyebrow>Tu historia, mes a mes</Eyebrow>
          <Badge tone="ink">leído con: {source}</Badge>
        </div>
        <Timeline
          grid={grid}
          onSelect={(i) => {
            setHighlight(i);
            document
              .getElementById(`finding-${String(i)}`)
              ?.scrollIntoView({ behavior: "smooth", block: "center" });
          }}
        />
      </Card>

      <div className="grid gap-6 lg:grid-cols-[1.15fr_1fr]">
        <Card>
          <Eyebrow>Lo que encontramos</Eyebrow>
          {report.findings.length === 0 ? (
            <p className="mt-4 text-ink-2">
              No hay huecos ni meses incompletos. Si recuerdas un empleo que no ves, agrégalo abajo.
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {report.findings.map((f, i) => {
                const d = describe(f);
                const start = "period" in f ? f.period : f.from;
                const canLetter = f.kind !== "simultaneous";
                return (
                  <li
                    key={i}
                    id={`finding-${String(i)}`}
                    className={`rounded-xl border p-4 transition ${highlight === i ? "border-ink" : "border-line"} ${f.severity === "high" ? "bg-gap-soft/50" : ""}`}
                  >
                    <div className="flex items-start gap-3">
                      {canLetter && (
                        <input
                          type="checkbox"
                          checked={selected.has(i)}
                          onChange={() => {
                            toggle(i);
                          }}
                          aria-label="Incluir en la carta"
                          className="mt-1 h-4 w-4 accent-[var(--gap)]"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge
                            tone={
                              f.severity === "high"
                                ? "gap"
                                : f.severity === "medium"
                                  ? "short"
                                  : "ink"
                            }
                          >
                            {SEVERITY_LABEL[f.severity]}
                          </Badge>
                          {canLetter && (
                            <span className="font-mono text-[11px] text-ink-3">
                              {correctionForm(start) === "formulario-2"
                                ? "Formulario 2 (antes de 1995)"
                                : "Formulario 3"}
                            </span>
                          )}
                        </div>
                        <p className="mt-1.5 font-medium">{d.title}</p>
                        <p className="mt-0.5 text-sm text-ink-2">{d.detail}</p>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <div className="space-y-6">
          <DeclaredJobs declared={declared} onChange={onDeclared} />
          <Card>
            <Eyebrow>Qué llevar</Eyebrow>
            <ul className="mt-3 space-y-1.5 text-sm text-ink-2">
              {EVIDENCE.map((e) => (
                <li key={e} className="flex gap-2">
                  <span className="text-gap">●</span>
                  {e}
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>

      {aiEnabled && (
        <Assistant
          contributions={contributions}
          onLetter={(l) => {
            setAiLetter(l);
          }}
        />
      )}

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Eyebrow>La carta (derecho de petición)</Eyebrow>
          {shownLetter && (
            <div className="flex gap-2">
              <Button
                variant="ghost"
                onClick={() => {
                  void navigator.clipboard.writeText(shownLetter).then(() => {
                    setCopied(true);
                    setTimeout(() => {
                      setCopied(false);
                    }, 1500);
                  });
                }}
              >
                {copied ? "Copiada" : "Copiar"}
              </Button>
              <Button
                onClick={() => {
                  const url = URL.createObjectURL(
                    new Blob([shownLetter], { type: "text/plain;charset=utf-8" }),
                  );
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = "derecho-de-peticion-historia-laboral.txt";
                  a.click();
                  URL.revokeObjectURL(url);
                }}
              >
                Descargar
              </Button>
            </div>
          )}
        </div>
        {shownLetter ? (
          <pre className="mt-4 max-h-96 overflow-auto rounded-xl bg-paper-2 p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap">
            {shownLetter}
          </pre>
        ) : (
          <p className="mt-3 text-sm text-ink-2">
            Marca los hallazgos que quieres reclamar y la carta aparece aquí.
          </p>
        )}
        <p className="mt-3 text-xs text-ink-3">
          Reemplaza [NOMBRE] y [CEDULA], adjunta tus soportes y radícala en Colpensiones. Esto es
          una guía, no asesoría legal.
        </p>
      </Card>
    </div>
  );
}

function DeclaredJobs({
  declared,
  onChange,
}: {
  declared: readonly DeclaredJob[];
  onChange: (jobs: DeclaredJob[]) => void;
}) {
  const [employer, setEmployer] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const valid = employer.trim().length > 1 && from && to && from <= to;
  return (
    <Card>
      <Eyebrow>¿Trabajaste en algún lado que no ves?</Eyebrow>
      <p className="mt-2 text-sm text-ink-2">
        Agrégalo y lo cruzamos con tu historia. Así un hueco pasa de “tal vez” a “reclama ya”.
      </p>
      {declared.length > 0 && (
        <ul className="mt-3 space-y-1.5 text-sm">
          {declared.map((j, i) => (
            <li
              key={`${j.employer}-${String(i)}`}
              className="flex items-center justify-between gap-2 rounded-lg bg-paper-2 px-3 py-1.5"
            >
              <span className="truncate">
                {j.employer} <span className="text-ink-3">· {span(j.from, j.to)}</span>
              </span>
              <button
                type="button"
                aria-label={`Quitar ${j.employer}`}
                className="text-ink-3 hover:text-gap"
                onClick={() => {
                  onChange(declared.filter((_, k) => k !== i));
                }}
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
      <form
        className="mt-3 grid grid-cols-2 gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid) return;
          onChange([
            ...declared,
            { employer: employer.trim(), from: monthInput(from), to: monthInput(to) },
          ]);
          setEmployer("");
          setFrom("");
          setTo("");
        }}
      >
        <input
          value={employer}
          onChange={(e) => {
            setEmployer(e.target.value);
          }}
          placeholder="Empresa"
          aria-label="Empresa"
          className="col-span-2 rounded-lg border border-ink-4 bg-paper px-3 py-2 text-sm focus:border-ink focus:outline-none"
        />
        <input
          type="month"
          aria-label="Desde"
          value={from}
          onChange={(e) => {
            setFrom(e.target.value);
          }}
          className="rounded-lg border border-ink-4 bg-paper px-3 py-2 text-sm"
        />
        <input
          type="month"
          aria-label="Hasta"
          value={to}
          onChange={(e) => {
            setTo(e.target.value);
          }}
          className="rounded-lg border border-ink-4 bg-paper px-3 py-2 text-sm"
        />
        <Button type="submit" variant="ghost" className="col-span-2" disabled={!valid}>
          Agregar empleo
        </Button>
      </form>
    </Card>
  );
}
