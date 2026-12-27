import {
  ArrowUpRight,
  ChevronDown,
  EyeOff,
  FileSearch,
  FileText,
  Lock,
  ScrollText,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { App } from "@/components/app";
import { GithubIcon } from "@/components/icons";
import { SectionHeading } from "@/components/ui";

const REPO = "https://github.com/Andres-GP/gapless";
const COLPENSIONES = "https://sede.colpensiones.gov.co/tramite/updInfo/55/";

const STEPS = [
  {
    icon: <FileText />,
    title: "Descarga tu historia",
    body: "Pídela gratis en la sede electrónica de Colpensiones o en la app o web de tu fondo privado. Sirve el PDF o el texto copiado.",
  },
  {
    icon: <FileSearch />,
    title: "Súbela aquí",
    body: "La leemos en tu navegador y comparamos mes a mes. En unos segundos ves qué meses no aparecen y cuánto te atrasan la pensión.",
  },
  {
    icon: <ScrollText />,
    title: "Reclama",
    body: "Marca lo que quieres corregir y te armamos el derecho de petición, con la lista de soportes que sirven.",
  },
];

const FAQ = [
  {
    q: "¿Dónde saco mi historia laboral?",
    a: (
      <>
        Si estás en Colpensiones, entra a la{" "}
        <a className="link" href={COLPENSIONES} target="_blank" rel="noreferrer">
          sede electrónica
        </a>
        , regístrate con tu cédula y pide el reporte de semanas cotizadas. Llega al correo en PDF y
        la clave es tu número de cédula sin puntos. Si estás en un fondo privado (Porvenir,
        Protección, Colfondos o Skandia), búscalo como extracto o historia laboral en su app.
      </>
    ),
  },
  {
    q: "¿Me dice cuántas semanas me faltan para pensionarme?",
    a: "Sí, son dos cosas distintas y ves las dos. Primero, las semanas que ya trabajaste y no aparecen en tu historia, que son las que puedes reclamar. Después, con tu edad, cuántas te faltan por cotizar, en qué fecha te podrías pensionar y cuántos meses la adelantas si te corrigen los huecos.",
  },
  {
    q: "¿Por qué no pegar mi historia en ChatGPT?",
    a: "Puedes, y para ver los huecos muchas veces sirve. La diferencia es que aquí tu cédula y tus salarios no salen de tu navegador, las cuentas las hace un código con pruebas que siempre da lo mismo, y sales con la causa de cada mes que no contó, la fecha calculada con las reglas vigentes, la carta según cada caso y el plazo que tienen para responderte.",
  },
  {
    q: "¿Sirve si estoy en un fondo privado?",
    a: "Sí. Funciona con la historia laboral de Colpensiones y con la de Porvenir, Protección, Colfondos o Skandia. Si el formato de tu fondo no lo reconocemos, lo puede leer la IA, con tus datos tapados. La carta la diriges a tu fondo. Eso sí: los formularios 2 y 3 son de Colpensiones; en un fondo privado pregunta por su propio trámite de corrección.",
  },
  {
    q: "¿Es seguro subir mi PDF?",
    a: "Tu PDF no se sube a ningún lado: se abre y se lee dentro de tu navegador. No hay cuentas, cookies ni analítica, y el código es abierto para que cualquiera lo revise.",
  },
  {
    q: "¿Y si no reconoce mi documento?",
    a: "Puedes pedir que lo lea una IA. Antes de enviar nada te mostramos el texto con tu cédula, nombre, correo, teléfono y salarios ya tapados, y tú decides si lo mandas.",
  },
  {
    q: "Mi empresa no pagó la pensión. ¿Pierdo esas semanas?",
    a: "No deberías. Si la empresa te afilió y no pagó, cobrarle le toca al fondo, y la Corte Constitucional ha dicho que esa mora no se te puede trasladar. Si nunca te afilió, la empresa debe pagar un cálculo actuarial por ese tiempo. Gapless lee las observaciones de tu reporte de Colpensiones, te dice cuál es tu caso y arma la carta con lo que toca pedir.",
  },
  {
    q: "¿Qué hago con la carta?",
    a: "Es un derecho de petición. Llena tus datos aquí mismo, descárgala en Word o PDF y adjunta los soportes. En Colpensiones se radica en su sede electrónica o en un punto de atención; en un fondo privado, por sus canales de peticiones (PQRS). Por ley tienen 15 días hábiles para responderte: pon la fecha en que la radicaste y te damos el recordatorio y, si no contestan, una tutela para pedir la respuesta.",
  },
  {
    q: "¿Cuánto cuesta?",
    a: "Nada. No hay plan pago ni letra pequeña. Corre en servicios gratuitos y es de código abierto.",
  },
  {
    q: "¿Esto reemplaza a un abogado?",
    a: "No. Gapless te muestra lo que dice tu historia y te ayuda a pedir la corrección. Si tu caso es complicado, un abogado laboralista o la Defensoría del Pueblo te pueden ayudar.",
  },
];

export default function Page() {
  const aiEnabled = Boolean(process.env.GEMINI_API_KEY);
  return (
    <div className="overflow-x-clip">
      <a
        href={COLPENSIONES}
        target="_blank"
        rel="noreferrer"
        className="group block bg-brand-soft px-5 py-2 text-center text-[13px] text-ink-2 hover:text-ink"
      >
        La reforma pensional empieza el 1 de abril de 2027. Revisa tu historia antes.{" "}
        <span className="font-medium text-brand underline-offset-4 group-hover:underline">
          Pedirla en Colpensiones →
        </span>
      </a>

      <header className="sticky top-0 z-30 border-b border-transparent bg-cream/80 backdrop-blur-md supports-[backdrop-filter]:bg-cream/70">
        <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <a href="/" className="flex items-center gap-2 text-[17px] font-semibold tracking-tight">
            <Logo />
            gapless
          </a>
          <div className="hidden items-center gap-1 text-sm text-ink-2 md:flex">
            <a className="rounded-lg px-3 py-2 hover:bg-ink/5 hover:text-ink" href="#como">
              Cómo funciona
            </a>
            <a className="rounded-lg px-3 py-2 hover:bg-ink/5 hover:text-ink" href="#privacidad">
              Privacidad
            </a>
            <a className="rounded-lg px-3 py-2 hover:bg-ink/5 hover:text-ink" href="#preguntas">
              Preguntas
            </a>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={REPO}
              className="hidden h-9 items-center gap-1.5 rounded-lg px-3 text-sm text-ink-2 hover:bg-ink/5 hover:text-ink sm:flex"
            >
              <GithubIcon className="h-4 w-4" /> Código
            </a>
            <a
              href="#empezar"
              className="inline-flex h-9 items-center rounded-lg bg-brand px-3.5 text-sm font-medium text-on-brand hover:bg-brand-ink"
            >
              Revisar mi historia
            </a>
          </div>
        </nav>
      </header>

      <main>
        <App aiEnabled={aiEnabled} />

        <section id="como" className="mx-auto max-w-6xl scroll-mt-20 px-5 pt-28">
          <SectionHeading kicker="Cómo funciona" title="Tres pasos, ninguno con fila." center>
            Lo que antes era sentarse con una tabla de diez páginas y una calculadora.
          </SectionHeading>
          <ol className="mt-12 grid gap-4 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li
                key={s.title}
                className="relative rounded-3xl bg-surface p-7 shadow-[var(--shadow-card)] ring-1 ring-line"
              >
                <span className="absolute top-6 right-6 font-display text-5xl font-semibold text-cream-2">
                  {i + 1}
                </span>
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-soft text-brand [&>svg]:h-5 [&>svg]:w-5">
                  {s.icon}
                </span>
                <h3 className="mt-5 text-xl font-semibold tracking-tight">{s.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-ink-2">{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="privacidad" className="mx-auto max-w-6xl scroll-mt-20 px-5 pt-28">
          <div className="grid gap-10 overflow-hidden rounded-[32px] bg-surface p-8 ring-1 ring-line sm:p-12 lg:grid-cols-[1fr_1.1fr] lg:gap-16">
            <div>
              <p className="text-sm font-medium text-brand">Privacidad</p>
              <h2 className="mt-2 text-3xl font-semibold tracking-[-0.03em] text-balance sm:text-[42px] sm:leading-[1.08]">
                Tu PDF nunca sale de tu computador.
              </h2>
              <p className="mt-4 text-lg text-ink-2">
                Hablamos de tu cédula, tus empleadores y tus salarios. Lo diseñamos para que no
                tengas que confiar en nosotros.
              </p>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2">
              {[
                {
                  icon: <Lock />,
                  title: "Se lee en tu navegador",
                  body: "Las cuentas las hace un motor que corre en tu equipo. Nada de cálculos inventados.",
                },
                {
                  icon: <EyeOff />,
                  title: "Tapamos tus datos",
                  body: "Si usas la IA, primero quitamos cédula, nombre, correo, teléfono y salarios. Y lo ves antes.",
                },
                {
                  icon: <ShieldCheck />,
                  title: "Cifras verificadas",
                  body: "El asistente solo ve meses y días, y marcamos cualquier número que no salga del motor.",
                },
                {
                  icon: <Sparkles />,
                  title: "Sin cuentas ni rastreo",
                  body: "No pedimos registro, no usamos cookies ni analítica. El código está abierto.",
                },
              ].map((p) => (
                <li key={p.title} className="rounded-2xl bg-cream-2 p-5 ring-1 ring-line">
                  <span className="text-brand [&>svg]:h-5 [&>svg]:w-5">{p.icon}</span>
                  <p className="mt-3 font-medium">{p.title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-ink-2">{p.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="preguntas" className="mx-auto max-w-3xl scroll-mt-20 px-5 pt-28">
          <SectionHeading kicker="Preguntas" title="Lo que casi todos preguntan" center />
          <div className="mt-10 divide-y divide-line rounded-3xl bg-surface shadow-[var(--shadow-card)] ring-1 ring-line">
            {FAQ.map((f) => (
              <details key={f.q} className="group px-6 py-1 [&[open]>summary>svg]:rotate-180">
                <summary className="flex cursor-pointer items-center justify-between gap-4 py-4 text-[16px] font-medium select-none">
                  {f.q}
                  <ChevronDown className="h-4 w-4 shrink-0 text-ink-3 transition" />
                </summary>
                <div className="pb-5 text-[15px] leading-relaxed text-ink-2 [&_.link]:text-brand [&_.link]:underline [&_.link]:underline-offset-4">
                  {f.a}
                </div>
              </details>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-3xl px-5 pt-24">
          <figure className="relative rounded-3xl bg-marker/50 p-8 sm:p-10">
            <blockquote className="font-display text-xl leading-snug tracking-tight text-balance sm:text-2xl">
              Revisar la historia laboral a mano es eterno: tablas largas, códigos raros y nadie que
              te explique qué significa un mes con 18 días. Hice gapless para que eso tome un
              minuto. Si te sirve, pásaselo a alguien que se esté acercando a la pensión.
            </blockquote>
            <figcaption className="mt-6 flex items-center gap-3 text-sm">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-brand font-display text-base font-semibold text-on-brand">
                A
              </span>
              <span>
                <span className="block font-medium">Andrés García</span>
                <span className="text-ink-2">Hizo gapless, en Bogotá</span>
              </span>
            </figcaption>
          </figure>
        </section>
      </main>

      <footer className="mx-auto mt-24 max-w-6xl px-5 pb-12">
        <div className="flex flex-col gap-6 border-t border-line pt-8 text-sm text-ink-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-ink">
            <Logo />
            <span className="font-semibold">gapless</span>
            <span className="text-ink-3">· una guía, no asesoría legal</span>
          </div>
          <div className="flex flex-wrap gap-5">
            <a className="hover:text-ink" href={COLPENSIONES} target="_blank" rel="noreferrer">
              Colpensiones <ArrowUpRight className="inline h-3.5 w-3.5" />
            </a>
            <a className="hover:text-ink" href={REPO}>
              Código abierto, MIT <ArrowUpRight className="inline h-3.5 w-3.5" />
            </a>
          </div>
        </div>
        <p className="mt-4 text-xs text-ink-3">
          No estamos afiliados a Colpensiones ni a ningún fondo de pensiones.
        </p>
      </footer>
    </div>
  );
}

function Logo() {
  return (
    <span className="flex h-6 items-end gap-[3px]" aria-hidden>
      <span className="h-3.5 w-[5px] rounded-[2px] bg-ink" />
      <span className="h-5 w-[5px] rounded-[2px] bg-ink" />
      <span className="h-5 w-[5px] rounded-[2px] border-[1.5px] border-dashed border-gap" />
      <span className="h-4 w-[5px] rounded-[2px] bg-ink" />
    </span>
  );
}
