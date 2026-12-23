import { App } from "@/components/app";

const REPO = "https://github.com/Andres-GP/gapless";

const STEPS = [
  [
    "Descarga tu historia",
    "En la sede electrónica de Colpensiones, gratis. Llega en PDF a tu correo; la clave es tu cédula.",
  ],
  [
    "Súbela aquí",
    "Se lee en tu navegador. Si el formato es raro, puedes usar IA, y antes de enviar ves qué datos tapamos.",
  ],
  ["Reclama", "Cada hueco con su periodo, el formulario que aplica y la carta lista para radicar."],
] as const;

export default function Page() {
  const aiEnabled = Boolean(process.env.GEMINI_API_KEY);
  return (
    <main className="overflow-x-clip pb-24">
      <header className="absolute inset-x-0 top-0 z-10">
        <nav className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
          <a href="/" className="flex items-center gap-2 font-semibold tracking-tight">
            <span className="flex gap-[3px]" aria-hidden>
              <span className="h-4 w-1.5 rounded-sm bg-ink" />
              <span className="h-4 w-1.5 rounded-sm bg-ink" />
              <span className="h-4 w-1.5 rounded-sm border border-dashed border-gap" />
              <span className="h-4 w-1.5 rounded-sm bg-ink" />
            </span>
            gapless
          </a>
          <a href={REPO} className="text-sm text-ink-2 hover:text-ink">
            Código abierto ↗
          </a>
        </nav>
      </header>

      <App aiEnabled={aiEnabled} />

      <section className="mx-auto mt-28 max-w-6xl px-5">
        <ol className="grid gap-4 sm:grid-cols-3">
          {STEPS.map(([title, body], i) => (
            <li key={title} className="rounded-2xl border border-line p-6">
              <p className="font-mono text-xs text-gap">0{String(i + 1)}</p>
              <p className="mt-3 text-lg font-medium tracking-tight">{title}</p>
              <p className="mt-2 text-sm text-ink-2">{body}</p>
            </li>
          ))}
        </ol>
        <p className="mt-6 text-center text-sm text-ink-2">
          <a
            className="underline decoration-ink-4 underline-offset-4 hover:decoration-ink"
            href="https://sede.colpensiones.gov.co/tramite/updInfo/55/"
            rel="noreferrer"
            target="_blank"
          >
            Pedir mi historia laboral en Colpensiones ↗
          </a>
        </p>
      </section>

      <section className="mx-auto mt-24 grid max-w-6xl gap-10 px-5 sm:grid-cols-2">
        <div>
          <p className="font-mono text-[11px] tracking-[0.18em] text-ink-3 uppercase">Privacidad</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight">
            Tu PDF nunca sale de tu computador.
          </h2>
        </div>
        <ul className="space-y-3 text-ink-2">
          <li>
            Las cuentas las hace un motor determinístico en tu navegador: no hay cálculos
            inventados.
          </li>
          <li>
            La IA es opcional. Solo recibe texto sin cédula, nombre, correo, teléfono ni salarios, y
            tú lo ves antes.
          </li>
          <li>
            El asistente solo ve empleadores, meses y días, y marca cualquier cifra que no salga del
            motor.
          </li>
          <li>No hay cuentas, cookies ni analítica. El código es abierto: revísalo.</li>
        </ul>
      </section>

      <footer className="mx-auto mt-24 flex max-w-6xl flex-wrap items-center justify-between gap-3 border-t border-line px-5 pt-6 text-xs text-ink-3">
        <p>Gapless es una guía, no asesoría legal. No está afiliado a Colpensiones.</p>
        <a href={REPO} className="hover:text-ink">
          MIT · github.com/Andres-GP/gapless
        </a>
      </footer>
    </main>
  );
}
