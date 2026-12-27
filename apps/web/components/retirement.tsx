"use client";

import {
  REFORM_START,
  RETIREMENT_AGE,
  TRANSITION_WEEKS,
  compare,
  calendarWeeks,
  ordinal,
  projectRetirement,
  withRecovered,
  ym,
  type Finding,
  type Report,
  type RetirementProfile,
} from "@gapless/core";
import { Hourglass } from "lucide-react";
import { useMemo, useState } from "react";
import { MONTH, monthInput, monthLabel, weeksLabel } from "@/lib/format";
import { Card, CardTitle, inputClass } from "./ui";

const SOURCES = [
  ["Sentencia C-197 de 2023", "https://www.corteconstitucional.gov.co/relatoria/2023/C-197-23.htm"],
  ["Sentencia C-054 de 2024", "https://www.corteconstitucional.gov.co/relatoria/2024/C-054-24.htm"],
  ["Ley 2381 de 2024", "https://normativa.colpensiones.gov.co/compilacion/docs/ley_2381_2024.htm"],
] as const;

/** Rounded up: "te faltan 0 semanas" must only show when it is true. */
const up = (n: number) => weeksLabel(Math.ceil(n));

export function Retirement({
  report,
  chosen,
  example,
}: {
  report: Report;
  /** Findings marked for the letter: what the person expects to recover. */
  chosen: readonly Finding[];
  example: boolean;
}) {
  const [sex, setSex] = useState<RetirementProfile["sex"] | null>(example ? "female" : null);
  const [birth, setBirth] = useState(example ? "1972-05" : "");
  const [system, setSystem] = useState<RetirementProfile["system"]>("public");
  const now = useMemo(() => {
    const d = new Date();
    return ym(d.getFullYear(), d.getMonth() + 1);
  }, []);

  const born = MONTH.test(birth) ? monthInput(birth) : null;
  const tooYoung = born !== null && compare(born, ym(now.year - 14, now.month)) > 0;
  const result = useMemo(() => {
    if (!sex || !MONTH.test(birth) || tooYoung) return null;
    const profile = { sex, birth: monthInput(birth), system };
    return {
      sex,
      today: projectRetirement(report.months, profile, now),
      fixed: projectRetirement(withRecovered(report.months, chosen), profile, now),
    };
  }, [sex, birth, system, tooYoung, report, chosen, now]);

  return (
    <Card>
      <CardTitle icon={<Hourglass />}>¿Cuánto te falta para pensionarte?</CardTitle>
      <p className="mt-2 max-w-2xl text-sm text-ink-2">
        Las semanas perdidas pesan distinto según tu edad. Con estos tres datos calculamos tu fecha,
        y cuánto cambia si te corrigen lo que marcaste. No salen de tu navegador.
      </p>

      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        <Choice
          legend="Para la ley, eres"
          name="sexo"
          value={sex}
          onChange={setSex}
          options={[
            ["female", "Mujer"],
            ["male", "Hombre"],
          ]}
        />
        <label className="text-xs text-ink-3">
          Mes en que naciste
          <input
            type="month"
            placeholder="AAAA-MM"
            value={birth}
            onChange={(e) => {
              setBirth(e.target.value);
            }}
            className={`${inputClass} mt-1 h-10 text-ink`}
          />
        </label>
        <Choice
          legend="Cotizas en"
          name="sistema"
          value={system}
          onChange={setSystem}
          options={[
            ["public", "Colpensiones"],
            ["private", "Fondo privado"],
          ]}
        />
      </div>
      {tooYoung && (
        <p role="alert" className="mt-3 text-sm text-gap">
          Revisa el mes de nacimiento.
        </p>
      )}

      {result && (
        <Outcome
          {...result}
          system={system}
          now={now}
          extra={calendarWeeks(report.months) - report.totalWeeks}
        />
      )}
    </Card>
  );
}

type Projection = ReturnType<typeof projectRetirement>;

function Outcome({
  sex,
  today,
  fixed,
  system,
  now,
  extra,
}: {
  sex: RetirementProfile["sex"];
  today: Projection;
  fixed: Projection;
  system: RetirementProfile["system"];
  now: ReturnType<typeof ym>;
  /** Weeks gained by counting calendar days. */
  extra: number;
}) {
  const months = ordinal(today.date) - ordinal(fixed.date);
  const saved = today.missingWeeks - fixed.missingWeeks;
  const age = RETIREMENT_AGE[sex];
  const threshold = TRANSITION_WEEKS[sex];
  const crosses = !today.keepsOldRules && fixed.keepsOldRules;
  return (
    <div aria-live="polite">
      <dl className="mt-6 grid gap-px overflow-hidden rounded-2xl bg-line ring-1 ring-line sm:grid-cols-3">
        {[
          ["Semanas que te faltan", up(today.missingWeeks)],
          ["Semanas que te pedirán", weeksLabel(today.requiredWeeks)],
          [
            "Te podrías pensionar en",
            today.limitedBy === "none" ? "Ya cumples" : monthLabel(today.date),
          ],
        ].map(([label, value]) => (
          <div key={label} className="bg-cream-2 px-5 py-4">
            <dt className="text-sm text-ink-3">{label}</dt>
            <dd className="mt-1 font-display text-2xl font-semibold tracking-tight tabular">
              {value}
            </dd>
          </div>
        ))}
      </dl>

      {months > 0 ? (
        <p className="mt-4 rounded-2xl bg-ok-soft p-4 text-[15px] leading-relaxed">
          Si te corrigen lo que marcaste, te podrías pensionar en{" "}
          <strong className="text-ok">
            {fixed.limitedBy === "none" ? "este momento" : monthLabel(fixed.date)}:{" "}
            {months === 1 ? "1 mes antes" : `${String(months)} meses antes`}
          </strong>
          .
        </p>
      ) : saved > 0 ? (
        <p className="mt-4 rounded-2xl bg-ok-soft p-4 text-[15px] leading-relaxed">
          Si te corrigen lo que marcaste, tendrías que cotizar{" "}
          <strong className="text-ok">{up(saved)} semanas menos</strong>. La fecha no cambia porque
          la pone tu edad ({age} años).
        </p>
      ) : (
        <p className="mt-4 rounded-2xl bg-cream p-4 text-sm text-ink-2">
          {today.limitedBy === "none"
            ? "Con lo que ya aparece cumples edad y semanas. Pregunta por tu trámite de pensión."
            : today.missingWeeks === 0
              ? `Ya tienes las semanas. Solo falta que cumplas ${String(age)} años.`
              : "Marca abajo “En la carta” en lo que quieras reclamar y verás cuánto te ayuda."}
        </p>
      )}

      {compare(now, REFORM_START) < 0 && (
        <p
          className={`mt-3 rounded-2xl p-4 text-sm leading-relaxed ${crosses ? "bg-gap-soft" : "bg-cream text-ink-2"}`}
        >
          {crosses ? (
            <>
              <strong>Ojo con el 1 de abril de 2027.</strong> Ese día la reforma mira si tienes{" "}
              {threshold} semanas para dejarte con las reglas de hoy. Llegarías con{" "}
              {weeksLabel(Math.floor(today.weeksAtReform))}, y con lo que marcaste pasarías a{" "}
              {weeksLabel(Math.floor(fixed.weeksAtReform))}. Conviene reclamar ya.
            </>
          ) : (
            <>
              El 1 de abril de 2027 llegarías con {weeksLabel(Math.floor(today.weeksAtReform))}{" "}
              semanas. La reforma pide {threshold} para dejarte con las reglas de hoy:{" "}
              {today.keepsOldRules ? "seguirías con ellas" : "pasarías a las nuevas"}.
            </>
          )}
        </p>
      )}

      {extra >= 1 && (
        <p className="mt-3 rounded-2xl bg-cream p-4 text-sm leading-relaxed text-ink-2">
          <strong className="text-ink">
            Podrías tener {weeksLabel(Math.floor(extra))} semanas más
          </strong>{" "}
          sin corregir nada. Tu reporte cuenta meses de 30 días, pero la Corte Suprema dijo en 2024
          que se cuentan los días del calendario (
          <a
            className="underline"
            href="https://normativa.colpensiones.gov.co/compilacion/docs/CSJ_SCL_SL138_2024_2024.htm"
            target="_blank"
            rel="noreferrer"
          >
            sentencia SL138 de 2024
          </a>
          ). Pídelo cuando solicites la pensión; no siempre lo aplican sin demanda, así que no lo
          sumamos a tu fecha.
        </p>
      )}

      <details className="mt-3 text-xs leading-relaxed text-ink-3">
        <summary className="cursor-pointer py-1 text-ink-2 select-none">
          Cómo lo calculamos y qué no incluye
        </summary>
        <ul className="mt-2 list-disc space-y-1 pl-4">
          <li>Suponemos que cotizas todos los meses completos desde ahora. Si paras, se corre.</li>
          <li>
            Edad: 57 años para mujeres y 62 para hombres. Semanas: 1.300; para mujeres bajan cada
            año hasta 1.000 en 2036.
          </li>
          {system === "private" && (
            <li>
              En fondo privado usamos la garantía de pensión mínima: 1.150 semanas, que para mujeres
              bajan hasta 1.000 en 2035. Si tu ahorro alcanza, te podrías pensionar antes; eso no lo
              calculamos.
            </li>
          )}
          <li>
            No incluye regímenes especiales, pensión por alto riesgo ni por hijo con discapacidad, y
            tampoco el descuento de semanas por hijos de la reforma, que sigue en revisión.
          </li>
          <li>
            Reglas consultadas en diciembre de 2026:{" "}
            {SOURCES.map(([label, href], i) => (
              <span key={href}>
                {i > 0 && ", "}
                <a className="underline" href={href} target="_blank" rel="noreferrer">
                  {label}
                </a>
              </span>
            ))}
            .
          </li>
        </ul>
      </details>
    </div>
  );
}

function Choice<T extends string>({
  legend,
  name,
  value,
  onChange,
  options,
}: {
  legend: string;
  name: string;
  value: T | null;
  onChange: (value: T) => void;
  options: readonly (readonly [T, string])[];
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="text-xs text-ink-3">{legend}</legend>
      <div className="mt-1 flex h-10 rounded-xl bg-cream p-1 ring-1 ring-line">
        {options.map(([v, label]) => (
          <label
            key={v}
            className={`flex flex-1 cursor-pointer items-center justify-center rounded-lg px-2 text-[13px] whitespace-nowrap transition has-focus-visible:ring-2 has-focus-visible:ring-brand ${value === v ? "bg-surface-2 font-medium text-ink" : "text-ink-2 hover:text-ink"}`}
          >
            <input
              type="radio"
              name={name}
              checked={value === v}
              onChange={() => {
                onChange(v);
              }}
              className="sr-only"
            />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
