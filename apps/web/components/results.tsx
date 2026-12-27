"use client";

import { correctionLetter, describeFinding } from "@gapless/ai/browser";
import {
  EVIDENCE,
  analyze,
  correctionForms,
  type Contribution,
  type DeclaredJob,
  type Finding,
} from "@gapless/core";
import { motion } from "framer-motion";
import {
  ArrowUpRight,
  BriefcaseBusiness,
  CalendarRange,
  Check,
  Copy,
  Download,
  ListChecks,
  Plus,
  ScrollText,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { MONTH, describe, monthInput, span, weeksLabel } from "@/lib/format";
import { buildGrid } from "@/lib/grid";
import {
  EMPTY_DATA,
  ENTITIES,
  fillLetter,
  letterFile,
  longDate,
  missingFields,
  unfillLetter,
  type LetterData,
  type LetterFormat,
} from "@/lib/letter";
import { Assistant } from "./assistant";
import { FollowUp } from "./follow-up";
import { LetterDataForm } from "./letter-data";
import { Retirement } from "./retirement";
import { Timeline } from "./timeline";
import { Badge, Button, Card, CardTitle, inputClass } from "./ui";

export interface ResultsProps {
  contributions: readonly Contribution[];
  declared: readonly DeclaredJob[];
  onDeclared: (jobs: DeclaredJob[]) => void;
  note?: string | undefined;
  aiEnabled: boolean;
  example?: boolean;
}

const TONE = { high: "gap", medium: "short", low: "ink" } as const;
const LABEL = { high: "Reclama", medium: "Revisa", low: "Para saber" } as const;
const BAR = { high: "bg-gap", medium: "bg-short", low: "bg-ink-4" } as const;

export function Results({
  contributions,
  declared,
  onDeclared,
  note,
  aiEnabled,
  example = false,
}: ResultsProps) {
  const report = useMemo(
    () => analyze(contributions, { declaredJobs: declared }),
    [contributions, declared],
  );
  const grid = useMemo(() => buildGrid(report), [report]);
  const initial = () =>
    new Set(report.findings.flatMap((f, i) => (f.severity === "high" ? [i] : [])));
  const [selected, setSelected] = useState<Set<number>>(initial);
  const [aiLetter, setAiLetter] = useState<string | null>(null);
  const [highlight, setHighlight] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const [data, setData] = useState<LetterData>(EMPTY_DATA);
  const [menu, setMenu] = useState(false);
  const today = useMemo(() => longDate(new Date()), []);
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menu) return;
    const close = (e: Event) => {
      if (
        e instanceof KeyboardEvent
          ? e.key === "Escape"
          : !menuRef.current?.contains(e.target as Node)
      )
        setMenu(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [menu]);

  // Finding ids shift when the user declares a job: start the selection over.
  useEffect(() => {
    setSelected(new Set(report.findings.flatMap((f, i) => (f.severity === "high" ? [i] : []))));
    setAiLetter(null);
  }, [report]);

  const atStake = report.findings.reduce(
    (s, f) => s + ("weeksAtStake" in f ? f.weeksAtStake : 0),
    0,
  );
  const short = report.findings.filter((f) => f.kind === "partial-month").length;
  const toReview = report.findings.filter((f) => f.severity !== "low").length;
  const letter = useMemo(() => {
    const chosen = report.findings.flatMap((f, i) =>
      selected.has(i) && f.kind !== "simultaneous" ? [describeFinding(f, i + 1)] : [],
    );
    return chosen.length ? correctionLetter(chosen) : null;
  }, [report, selected]);
  const chosen = useMemo(
    () => report.findings.filter((_, i) => selected.has(i)),
    [report, selected],
  );
  const shownLetter = aiLetter ?? letter;

  // The letter is editable. Edits survive until the source letter changes; then
  // the user picks between the new one and their own. Nothing is stored.
  const [draft, setDraft] = useState(shownLetter ?? "");
  const [dirty, setDirty] = useState(false);
  const [incoming, setIncoming] = useState<string | null>(null);
  const [base, setBase] = useState(shownLetter);
  if (shownLetter !== base) {
    setBase(shownLetter);
    if (dirty && shownLetter) setIncoming(shownLetter);
    else {
      setDraft(shownLetter ?? "");
      setDirty(false);
      setIncoming(null);
    }
  }
  const applyLetter = (text: string) => {
    setDraft(text);
    setDirty(false);
    setIncoming(null);
  };

  const toggle = (i: number) => {
    setAiLetter(null);
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  };

  // The draft keeps placeholders like [NOMBRE]; what the person sees, copies and downloads is
  // the draft with their data in it.
  const filled = fillLetter(draft, data, today);
  const missing = missingFields(filled);
  const entity = ENTITIES.find((e) => e.value === data.entity) ?? ENTITIES[0];
  const isColpensiones = entity.value === "COLPENSIONES";

  function download(format: LetterFormat) {
    setMenu(false);
    const url = URL.createObjectURL(letterFile(filled, format));
    const a = document.createElement("a");
    a.href = url;
    a.download = `derecho-de-peticion-historia-laboral.${format}`;
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1000);
  }

  const renderFinding = (f: Finding, i: number) => {
    const d = describe(f);
    const forms = "period" in f ? correctionForms(f.period) : correctionForms(f.from, f.to);
    const canLetter = f.kind !== "simultaneous";
    const on = selected.has(i);
    return (
      <li
        key={i}
        id={`finding-${String(i)}`}
        className={`relative overflow-hidden rounded-2xl ring-1 transition ${highlight === i ? "ring-2 ring-brand" : "ring-line"}`}
      >
        <span className={`absolute inset-y-0 left-0 w-1 ${BAR[f.severity]}`} />
        <div className="py-4 pr-4 pl-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <Badge tone={TONE[f.severity]}>{LABEL[f.severity]}</Badge>
              <p className="mt-2 font-semibold tracking-tight">{d.title}</p>
              <p className="mt-1 text-sm leading-relaxed text-ink-2">{d.detail}</p>
              {f.kind === "unpaid" && f.note && (
                <p className="mt-2 text-xs text-ink-3">Tu reporte dice: “{f.note}”.</p>
              )}
            </div>
            {canLetter && (
              <label className="flex shrink-0 cursor-pointer items-center gap-2 text-xs text-ink-2 select-none">
                <span className="hidden sm:inline">En la carta</span>
                <input
                  type="checkbox"
                  checked={on}
                  onChange={() => {
                    toggle(i);
                  }}
                  className="peer sr-only"
                />
                <span
                  className={`relative h-6 w-10 rounded-full transition peer-focus-visible:ring-2 peer-focus-visible:ring-brand ${on ? "bg-brand" : "bg-ink-4"}`}
                >
                  <span
                    className={`absolute top-1 h-4 w-4 rounded-full bg-white shadow transition-all ${on ? "left-5" : "left-1"}`}
                  />
                </span>
              </label>
            )}
          </div>
          {canLetter && (
            <p className="mt-3 text-xs text-ink-3">
              {isColpensiones
                ? `Se corrige con el ${
                    forms.length > 1
                      ? "formulario 2 (hasta diciembre de 1994) y el formulario 3 (desde enero de 1995)"
                      : forms[0] === "formulario-2"
                        ? "formulario 2 (periodos antes de 1995)"
                        : "formulario 3"
                  }`
                : `Se corrige con una solicitud a ${entity.label}`}
            </p>
          )}
        </div>
      </li>
    );
  };

  return (
    <div className="space-y-5">
      <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
        <Card className="overflow-hidden p-0! sm:p-0!">
          <div className="p-6 sm:p-8">
            <h2 className="text-2xl font-semibold tracking-[-0.03em] text-balance sm:text-[34px] sm:leading-tight">
              {toReview > 0 ? (
                <>
                  Encontramos {toReview} {toReview === 1 ? "cosa" : "cosas"} para revisar
                  {atStake > 0 && (
                    <>
                      {" "}
                      y <span className="marker">{weeksLabel(atStake)} semanas</span> trabajadas que
                      quizá no te contaron.
                    </>
                  )}
                </>
              ) : (
                <>
                  {short > 0
                    ? `No faltan meses, pero ${short === 1 ? "uno quedó incompleto" : `${String(short)} quedaron incompletos`}.`
                    : "Tu historia se ve completa. Bien ahí."}
                </>
              )}
            </h2>
            <p className="mt-2 max-w-2xl text-ink-2">
              {toReview > 0
                ? "Abajo está cada caso explicado. Los marcados ya van en la carta; quita o agrega los que quieras."
                : short > 0
                  ? "Están en “Otras cosas para saber”. Si trabajaste el mes completo, actívalos para la carta."
                  : "No vemos meses vacíos ni incompletos. Si recuerdas un trabajo que no aparece, agrégalo abajo y lo cruzamos."}
            </p>
            {note && <p className="mt-3 text-sm text-ink-3">{note}</p>}
          </div>
          <dl className="grid grid-cols-2 gap-px border-t border-line bg-line sm:grid-cols-4">
            {[
              ["Semanas cotizadas", weeksLabel(report.totalWeeks)],
              [
                "Periodo",
                report.first && report.last
                  ? `${String(report.first.year)} a ${String(report.last.year)}`
                  : "—",
              ],
              ["Para revisar", String(toReview)],
              ["Semanas por reclamar", weeksLabel(atStake)],
            ].map(([label, value], i) => (
              <div key={label} className="bg-surface px-6 py-5 sm:px-8">
                <dt className="text-sm text-ink-3">{label}</dt>
                <dd
                  className={`mt-1 font-display text-2xl font-semibold tracking-tight tabular sm:text-3xl ${i === 3 && atStake > 0 ? "text-gap" : ""}`}
                >
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        </Card>
      </motion.div>

      <Card>
        <CardTitle icon={<CalendarRange />}>Tu historia, mes a mes</CardTitle>
        <div className="mt-5">
          <Timeline
            grid={grid}
            onSelect={(i) => {
              setHighlight(i);
              document
                .getElementById(`finding-${String(i)}`)
                ?.scrollIntoView({ behavior: "smooth", block: "center" });
            }}
          />
        </div>
      </Card>

      <Retirement report={report} chosen={chosen} example={example} />

      <div className="grid items-start gap-5 lg:grid-cols-[1.1fr_1fr]">
        <Card>
          <CardTitle
            icon={<ListChecks />}
            aside={
              report.findings.length > 0 && (
                <span className="text-sm text-ink-3">{selected.size} en la carta</span>
              )
            }
          >
            Lo que encontramos
          </CardTitle>
          {report.findings.length === 0 ? (
            <p className="mt-5 rounded-2xl bg-ok-soft p-4 text-sm text-ok">
              Nada que reclamar por ahora.
            </p>
          ) : (
            <>
              <ul className="mt-5 space-y-3">
                {report.findings.map((f, i) => (f.severity === "low" ? null : renderFinding(f, i)))}
              </ul>
              {report.findings.some((f) => f.severity === "low") && (
                <details className="group mt-4">
                  <summary className="flex cursor-pointer items-center justify-between rounded-2xl bg-cream px-4 py-3 text-sm font-medium select-none hover:bg-cream-2">
                    Otras cosas para saber (
                    {report.findings.filter((f) => f.severity === "low").length})
                    <span className="text-ink-3 transition group-open:rotate-180">⌄</span>
                  </summary>
                  <ul className="mt-3 space-y-3">
                    {report.findings.map((f, i) =>
                      f.severity === "low" ? renderFinding(f, i) : null,
                    )}
                  </ul>
                </details>
              )}
            </>
          )}
        </Card>

        <div>
          <Card id="carta">
            <CardTitle
              icon={<ScrollText />}
              aside={
                shownLetter && (
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        void navigator.clipboard.writeText(filled).then(() => {
                          setCopied(true);
                          setTimeout(() => {
                            setCopied(false);
                          }, 1500);
                        });
                      }}
                    >
                      {copied ? <Check /> : <Copy />}
                      {copied ? "Copiada" : "Copiar"}
                    </Button>
                    <div className="relative" ref={menuRef}>
                      <Button
                        size="sm"
                        aria-haspopup="menu"
                        aria-expanded={menu}
                        onClick={() => {
                          setMenu((m) => !m);
                        }}
                      >
                        <Download />
                        Descargar
                      </Button>
                      {menu && (
                        <div
                          role="menu"
                          className="absolute right-0 z-20 mt-2 w-44 overflow-hidden rounded-2xl bg-surface p-1 text-sm shadow-lg ring-1 ring-line"
                        >
                          {(
                            [
                              ["docx", "Word (.docx)"],
                              ["pdf", "PDF"],
                              ["txt", "Texto (.txt)"],
                            ] as const
                          ).map(([format, label]) => (
                            <button
                              key={format}
                              type="button"
                              role="menuitem"
                              className="block w-full rounded-xl px-3 py-2 text-left text-ink hover:bg-cream"
                              onClick={() => {
                                download(format);
                              }}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )
              }
            >
              Tu carta
            </CardTitle>
            {shownLetter ? (
              <>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className={aiLetter ? "text-brand" : "text-ink-3"}>
                    {aiLetter ? "Redactada por el asistente. " : ""}
                    {dirty ? "Editada por ti." : "Puedes editarla aquí mismo."}
                  </span>
                  {dirty && !incoming && (
                    <button
                      type="button"
                      className="text-ink-2 underline underline-offset-2 hover:text-ink"
                      onClick={() => {
                        applyLetter(shownLetter);
                      }}
                    >
                      Volver a la original
                    </button>
                  )}
                </div>
                {incoming && (
                  <div
                    role="status"
                    className="mt-3 flex flex-wrap items-center gap-2 rounded-2xl bg-cream p-3 text-xs text-ink-2 ring-1 ring-line"
                  >
                    <span className="mr-auto">La carta cambió con tu selección.</span>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setIncoming(null);
                      }}
                    >
                      Seguir con la mía
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => {
                        applyLetter(incoming);
                      }}
                    >
                      Usar la nueva
                    </Button>
                  </div>
                )}
                <LetterDataForm data={data} onChange={setData} />
                {missing.length > 0 && (
                  <p className="mt-3 text-xs text-ink-3">
                    Faltan en la carta: {missing.map((m) => `[${m}]`).join(", ")}. Llénalos arriba o
                    escríbelos en la carta.
                  </p>
                )}
                <label htmlFor="carta-texto" className="sr-only">
                  Texto de tu carta, editable
                </label>
                <textarea
                  id="carta-texto"
                  value={filled}
                  onChange={(e) => {
                    const next = unfillLetter(e.target.value, data, today);
                    setDraft(next);
                    setDirty(next !== shownLetter);
                  }}
                  spellCheck
                  rows={18}
                  className="mt-3 block max-h-[560px] min-h-[320px] w-full resize-y rounded-2xl bg-cream p-5 text-[13px] leading-relaxed text-ink/90 ring-1 ring-line outline-none focus-visible:ring-2 focus-visible:ring-brand"
                />
              </>
            ) : (
              <p className="mt-5 rounded-2xl bg-cream p-5 text-sm text-ink-2">
                Activa “En la carta” en lo que quieras reclamar y la carta se arma sola aquí.
              </p>
            )}
            <ol className="mt-5 space-y-2 text-sm text-ink-2">
              {[
                "Llena tus datos y revisa la carta. Puedes cambiar lo que quieras ahí mismo.",
                isColpensiones
                  ? "Descárgala y adjunta tus soportes (abajo está la lista) y los formularios de corrección: el 1 con tus datos y el que indica cada caso."
                  : "Descárgala y adjunta tus soportes (abajo está la lista).",
                isColpensiones
                  ? "Radícala gratis en la sede electrónica de Colpensiones o en un punto de atención. No la mandes a un correo: no es un canal oficial. Guarda el número de radicado."
                  : `Radícala por los canales de peticiones (PQRS) de ${entity.label}: su web, su app o una oficina. Guarda el número de radicado.`,
              ].map((s, i) => (
                <li key={s} className="flex gap-3">
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-cream text-[11px] font-semibold text-ink">
                    {i + 1}
                  </span>
                  {s}
                </li>
              ))}
            </ol>
            {shownLetter && isColpensiones && (
              <a
                href="https://sede.colpensiones.gov.co/"
                target="_blank"
                rel="noreferrer"
                className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-ink underline underline-offset-4 hover:text-brand"
              >
                Ir a la sede electrónica de Colpensiones
                <ArrowUpRight className="h-4 w-4" />
              </a>
            )}
          </Card>
        </div>
      </div>

      {shownLetter && <FollowUp data={data} entity={entity.label} />}

      <div className="grid items-start gap-5 md:grid-cols-2">
        <DeclaredJobs declared={declared} onChange={onDeclared} />
        <Evidence />
      </div>

      {aiEnabled && (
        <Assistant
          contributions={contributions}
          onLetter={(l) => {
            setAiLetter(l);
            document.getElementById("carta")?.scrollIntoView({ behavior: "smooth" });
          }}
        />
      )}

      <p className="pt-2 text-center text-xs text-ink-3">
        Esto es una guía con lo que dice tu historia, no asesoría legal.
      </p>
    </div>
  );
}

function Evidence() {
  const [have, setHave] = useState<Set<string>>(new Set());
  return (
    <Card>
      <CardTitle
        icon={<Check />}
        aside={
          <span className="text-sm text-ink-3">
            {have.size} de {EVIDENCE.length}
          </span>
        }
      >
        Soportes que sirven
      </CardTitle>
      <p className="mt-2 text-sm text-ink-2">
        Con uno basta, pero entre más lleves, mejor. Ve marcando los que ya tienes.
      </p>
      <ul className="mt-4 space-y-1">
        {EVIDENCE.map((e) => {
          const on = have.has(e);
          return (
            <li key={e}>
              <label className="flex cursor-pointer items-start gap-3 rounded-xl px-2 py-2 text-sm hover:bg-cream/70">
                <input
                  type="checkbox"
                  checked={on}
                  onChange={() => {
                    setHave((prev) => {
                      const next = new Set(prev);
                      if (next.has(e)) next.delete(e);
                      else next.add(e);
                      return next;
                    });
                  }}
                  className="mt-0.5 h-4 w-4 rounded accent-[var(--ok)]"
                />
                <span className={on ? "text-ink-3 line-through" : ""}>{e}</span>
              </label>
            </li>
          );
        })}
      </ul>
    </Card>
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
  // Safari and Firefox show a plain text box for type="month", so the format is checked here.
  const valid = employer.trim().length > 1 && MONTH.test(from) && MONTH.test(to) && from <= to;
  return (
    <Card>
      <CardTitle icon={<BriefcaseBusiness />}>¿Falta algún trabajo?</CardTitle>
      <p className="mt-2 text-sm text-ink-2">
        Agrégalo y lo cruzamos con tu historia. Así un hueco pasa de “tal vez” a “reclama ya”.
      </p>
      {declared.length > 0 && (
        <ul className="mt-4 space-y-2">
          {declared.map((j, i) => (
            <li
              key={`${j.employer}-${String(i)}`}
              className="flex items-center justify-between gap-2 rounded-xl bg-cream px-3 py-2 text-sm"
            >
              <span className="min-w-0 truncate">
                <span className="font-medium">{j.employer}</span>{" "}
                <span className="text-ink-3">· {span(j.from, j.to)}</span>
              </span>
              <button
                type="button"
                aria-label={`Quitar ${j.employer}`}
                className="grid h-6 w-6 place-items-center rounded-md text-ink-3 hover:bg-surface hover:text-gap"
                onClick={() => {
                  onChange(declared.filter((_, k) => k !== i));
                }}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <form
        className="mt-4 grid grid-cols-2 gap-2"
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
          placeholder="Nombre de la empresa"
          aria-label="Empresa"
          className={`${inputClass} col-span-2`}
        />
        <label className="text-xs text-ink-3">
          Desde
          <input
            type="month"
            placeholder="AAAA-MM"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
            }}
            className={`${inputClass} mt-1`}
          />
        </label>
        <label className="text-xs text-ink-3">
          Hasta
          <input
            type="month"
            placeholder="AAAA-MM"
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
            }}
            className={`${inputClass} mt-1`}
          />
        </label>
        <Button type="submit" variant="secondary" className="col-span-2 mt-1" disabled={!valid}>
          <Plus />
          Agregar trabajo
        </Button>
      </form>
    </Card>
  );
}
