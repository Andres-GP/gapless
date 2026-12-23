<div align="center">

# Gapless

**Find the missing weeks in your Colombian pension history. Privately, in your browser.**

[![CI](https://github.com/Andres-GP/gapless/actions/workflows/ci.yml/badge.svg)](https://github.com/Andres-GP/gapless/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-black)](LICENSE)

[En español](#en-español) · [How it works](#how-it-works) · [Report a bug](https://github.com/Andres-GP/gapless/issues/new/choose)

</div>

> 🚧 **In active development.** The analysis engine is done and tested; the PDF reader and the web app are next.

## The problem

In Colombia your pension depends on the weeks you contributed. Those weeks live in a PDF from Colpensiones, the _historia laboral_, and it is common for months to be missing: an employer that didn't pay, a job reported under the wrong ID, a period lost when records moved between systems.

Most people find out when they try to retire, decades after the fact, when the proof is gone. The pension reform takes effect on **1 April 2027**, and fixing the record before that date matters.

Reading the PDF yourself is tedious. Paying a lawyer to do it is expensive. There was no free tool.

## What Gapless does

1. **Reads your _historia laboral_ PDF.** In your browser: the file never leaves your device.
2. **Rebuilds your timeline** month by month, counting weeks the way the system does.
3. **Finds the problems:** gaps, short months, and jobs you remember that the record doesn't show.
4. **Tells you what to do:** which correction form applies and which documents prove each period.

## How it works

```
apps/web          Next.js app. Reads the PDF locally and renders the timeline.
packages/core     The engine. Pure, deterministic TypeScript with no I/O.
```

The engine follows the rules of the Colombian system:

- A full month counts as **30 days**, whatever its length (PILA convention). Weeks = days ÷ 7.
- **Simultaneous jobs count once.** Two employers in the same month add to your contribution base, not to your weeks.
- **Every finding cites its source row**, so you can check it against the PDF.
- Periods before 1995 use correction form 2; from 1995, form 3.

AI is used only where it helps: explaining findings in plain language and drafting the correction request. Counting weeks and finding gaps is deterministic code, so the numbers are always reproducible.

## Privacy

Pension records contain your ID, salaries and employers. Gapless is built so that none of that reaches a server:

- The PDF is parsed in the browser.
- The optional AI step runs with **your own API key**, sent straight from your browser to the provider.
- No analytics on document contents, no accounts, no storage.

## Development

Requires Node 22 and pnpm.

```bash
pnpm install
pnpm test        # engine tests with coverage
pnpm lint        # ESLint, strict type-checked rules
pnpm typecheck
pnpm build
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for the branch model and commit conventions.

## En español

**Gapless** revisa tu historia laboral de Colpensiones y encuentra las semanas que te faltan: huecos, meses incompletos y empleos que recuerdas pero que no aparecen. Te dice qué formulario usar y qué documentos llevar para corregirla. Todo pasa en tu navegador: tu PDF nunca sale de tu computador. La reforma pensional entra en vigor el 1 de abril de 2027, así que conviene revisarla antes.

> Gapless es una herramienta informativa y no reemplaza la asesoría de Colpensiones ni de un abogado.

## License

[MIT](LICENSE)
