"use client";

import { useState } from "react";
import type { Cell } from "@/lib/grid";

const MONTHS = ["E", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
const STATE_CLASS: Record<Cell["state"], string> = {
  full: "bg-[#7c87a6]",
  partial: "bg-short",
  over: "bg-over",
  gap: "hatch ring-1 ring-gap ring-inset",
  none: "bg-cream-2",
};
const STATE_TEXT: Record<Cell["state"], string> = {
  full: "mes completo",
  partial: "mes incompleto",
  over: "dos empleos",
  gap: "sin aportes",
  none: "fuera del registro",
};

/** Every month of the record, one row per year. Hover or focus a month for details. */
export function Timeline({
  grid,
  onSelect,
}: {
  grid: readonly Cell[][];
  onSelect?: (finding: number) => void;
}) {
  const [active, setActive] = useState<Cell | null>(null);
  return (
    <div>
      <div className="overflow-x-auto pb-2">
        <table className="mx-auto border-separate border-spacing-[3px] text-[11px] text-ink-3">
          <caption className="sr-only">Meses cotizados por año</caption>
          <thead>
            <tr>
              <th />
              {MONTHS.map((m, i) => (
                <th key={i} scope="col" className="w-5 font-normal sm:w-6">
                  {m}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {grid.map((row) => (
              <tr key={row[0]?.year}>
                <th scope="row" className="pr-2 text-right font-normal tabular">
                  {row[0]?.year}
                </th>
                {row.map((c) => (
                  <td key={c.id} className="p-0">
                    <button
                      type="button"
                      aria-label={`${c.id}: ${STATE_TEXT[c.state]}, ${String(c.days)} días`}
                      onMouseEnter={() => {
                        setActive(c);
                      }}
                      onFocus={() => {
                        setActive(c);
                      }}
                      onClick={() => {
                        if (c.finding !== null) onSelect?.(c.finding);
                      }}
                      className={`block h-5 w-5 rounded-[5px] transition hover:scale-125 hover:shadow-md sm:h-6 sm:w-6 ${STATE_CLASS[c.state]}`}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex min-h-10 flex-wrap items-center justify-between gap-3 border-t border-line pt-3 text-xs text-ink-2">
        <p className="tabular" aria-live="polite">
          {active
            ? `${active.id} · ${STATE_TEXT[active.state]} · ${String(active.days)} días${active.employers.length ? ` · ${active.employers.join(", ")}` : ""}`
            : "Toca o pasa el cursor por un mes para ver el detalle"}
        </p>
        <ul className="flex flex-wrap gap-3">
          {(["full", "partial", "over", "gap"] as const).map((s) => (
            <li key={s} className="flex items-center gap-1.5">
              <span className={`inline-block h-3 w-3 rounded-[3px] ${STATE_CLASS[s]}`} />
              {STATE_TEXT[s]}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
