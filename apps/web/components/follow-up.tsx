"use client";

import { answerDeadline } from "@gapless/core";
import { CalendarPlus, Download, MailQuestion } from "lucide-react";
import { useMemo, useState } from "react";
import { parseDay, reminder, toDate, tutela } from "@/lib/follow-up";
import { fillLetter, letterFile, longDate, missingFields, type LetterData } from "@/lib/letter";
import { Button, Card, CardTitle, inputClass } from "./ui";

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

/** After filing: when the answer is due, a reminder for that day, and what to do if it never comes. */
export function FollowUp({ data, entity }: { data: LetterData; entity: string }) {
  const [filed, setFiled] = useState("");
  const [reference, setReference] = useState("");
  const [silent, setSilent] = useState(false);
  const today = useMemo(() => new Date(), []);

  const day = parseDay(filed);
  const future = day !== null && toDate(day) > today;
  const terms = day && !future ? answerDeadline(day) : null;
  const due = terms && longDate(toDate(terms.due));
  // The whole day counts for the entity.
  const overdue = terms !== null && today.getTime() >= toDate(terms.due).getTime() + 86_400_000;

  const text =
    day && due
      ? fillLetter(tutela(longDate(toDate(day)), due, reference.trim()), data, longDate(today))
      : "";
  const missing = missingFields(text);

  return (
    <Card>
      <CardTitle icon={<MailQuestion />}>¿Ya la radicaste?</CardTitle>
      <p className="mt-2 max-w-2xl text-sm text-ink-2">
        Tienen 15 días hábiles para responderte. Pon la fecha y te decimos cuándo se vence, y qué
        hacer si no contestan.
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-xs text-ink-3">
          Fecha en que la radicaste
          <input
            type="date"
            placeholder="AAAA-MM-DD"
            value={filed}
            onChange={(e) => {
              setFiled(e.target.value);
              setSilent(false);
            }}
            className={`${inputClass} mt-1 text-ink`}
          />
        </label>
        <label className="text-xs text-ink-3">
          Número de radicado (opcional)
          <input
            value={reference}
            onChange={(e) => {
              setReference(e.target.value);
            }}
            autoComplete="off"
            className={`${inputClass} mt-1 text-ink`}
          />
        </label>
      </div>
      {future && (
        <p role="alert" className="mt-3 text-sm text-gap">
          Esa fecha todavía no llega.
        </p>
      )}

      {terms && due && (
        <div aria-live="polite" className="mt-4 rounded-2xl bg-cream p-4 text-sm leading-relaxed">
          <p>
            {overdue ? "El plazo se venció el " : "Te deben responder a más tardar el "}
            <strong>{due}</strong>.
          </p>
          <p className="mt-1 text-ink-2">
            Si antes de ese día te avisan que necesitan más tiempo, el plazo va hasta el{" "}
            {longDate(toDate(terms.extended))}.
          </p>
          {overdue ? (
            <label className="mt-3 flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={silent}
                onChange={(e) => {
                  setSilent(e.target.checked);
                }}
                className="mt-0.5 h-4 w-4 accent-[var(--brand)]"
              />
              No me han respondido de fondo ni me avisaron que necesitan más tiempo
            </label>
          ) : (
            <Button
              size="sm"
              variant="secondary"
              className="mt-3"
              onClick={() => {
                save(reminder(terms.due, entity, new Date()), "plazo-historia-laboral.ics");
              }}
            >
              <CalendarPlus />
              Guardar en mi calendario
            </Button>
          )}
        </div>
      )}

      {overdue && silent && (
        <div className="mt-4">
          <p className="text-sm text-ink-2">
            Puedes presentar una tutela por derecho de petición. Es gratis, no necesitas abogado y
            se radica en línea en la Rama Judicial o en un juzgado. Pide que te respondan; no decide
            si te suman las semanas.
          </p>
          <pre className="mt-3 max-h-80 overflow-auto rounded-2xl bg-cream p-5 font-sans text-[13px] leading-relaxed whitespace-pre-wrap text-ink/90 ring-1 ring-line">
            {text}
          </pre>
          {missing.length > 0 && (
            <p className="mt-2 text-xs text-ink-3">
              Faltan: {missing.map((m) => `[${m}]`).join(", ")}. Llénalos en “Tus datos”, junto a la
              carta.
            </p>
          )}
          <div className="mt-3 flex gap-2">
            {(["docx", "pdf"] as const).map((format) => (
              <Button
                key={format}
                size="sm"
                variant={format === "docx" ? "primary" : "secondary"}
                onClick={() => {
                  save(letterFile(text, format), `tutela-derecho-de-peticion.${format}`);
                }}
              >
                <Download />
                {format === "docx" ? "Word" : "PDF"}
              </Button>
            ))}
          </div>
          <p className="mt-3 text-xs text-ink-3">
            Léela completa antes de firmarla: la presentas bajo juramento. Si tu caso es complicado,
            pide ayuda en la Personería o la Defensoría del Pueblo.
          </p>
        </div>
      )}
    </Card>
  );
}
