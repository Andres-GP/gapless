"use client";

import { ENTITIES, type LetterData } from "@/lib/letter";
import { inputClass } from "./ui";

const TEXT_FIELDS: readonly {
  key: Exclude<keyof LetterData, "entity">;
  label: string;
  placeholder: string;
  type?: string;
  inputMode?: "numeric" | "tel" | "email";
  autoComplete: string;
  wide?: boolean;
}[] = [
  {
    key: "name",
    label: "Nombre completo",
    placeholder: "Como aparece en tu cédula",
    autoComplete: "name",
    wide: true,
  },
  {
    key: "id",
    label: "Cédula",
    placeholder: "Sin puntos",
    inputMode: "numeric",
    autoComplete: "off",
  },
  { key: "city", label: "Ciudad", placeholder: "Bogotá", autoComplete: "address-level2" },
  {
    key: "address",
    label: "Dirección",
    placeholder: "Donde te pueden notificar",
    autoComplete: "street-address",
    wide: true,
  },
  {
    key: "phone",
    label: "Teléfono",
    placeholder: "300 123 4567",
    type: "tel",
    inputMode: "tel",
    autoComplete: "tel",
  },
  {
    key: "email",
    label: "Correo",
    placeholder: "tu@correo.com",
    type: "email",
    inputMode: "email",
    autoComplete: "email",
  },
];

/** The person's details for the letter. They live only in this page's memory. */
export function LetterDataForm({
  data,
  onChange,
}: {
  data: LetterData;
  onChange: (data: LetterData) => void;
}) {
  return (
    <fieldset className="mt-4 rounded-2xl p-4 ring-1 ring-line">
      <legend className="px-1 text-sm font-semibold text-ink">Tus datos</legend>
      <p className="text-xs text-ink-3">
        Llenan la carta solos. Se quedan en tu navegador: no se guardan ni se envían a ningún lado.
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        <label className="col-span-2 text-xs text-ink-3">
          Va dirigida a
          <select
            value={data.entity}
            onChange={(e) => {
              onChange({ ...data, entity: e.target.value });
            }}
            className={`${inputClass} mt-1`}
          >
            {ENTITIES.map((e) => (
              <option key={e.value} value={e.value}>
                {e.label}
              </option>
            ))}
          </select>
        </label>
        {TEXT_FIELDS.map((f) => (
          <label key={f.key} className={`text-xs text-ink-3 ${f.wide ? "col-span-2" : ""}`}>
            {f.label}
            <input
              type={f.type ?? "text"}
              inputMode={f.inputMode}
              autoComplete={f.autoComplete}
              value={data[f.key]}
              placeholder={f.placeholder}
              onChange={(e) => {
                onChange({ ...data, [f.key]: e.target.value });
              }}
              className={`${inputClass} mt-1`}
            />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
