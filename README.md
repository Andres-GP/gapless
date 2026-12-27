<div align="center">

# Gapless

**Find the missing weeks in your Colombian pension history. Privately, in your browser.**

[![CI](https://github.com/Andres-GP/gapless/actions/workflows/ci.yml/badge.svg)](https://github.com/Andres-GP/gapless/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-black)](LICENSE)

**[Try it → gapless-co.vercel.app](https://gapless-co.vercel.app)** · [See the sample](https://gapless-co.vercel.app/?ejemplo)

[En español](#en-español) · [How it works](#how-it-works) · [Report a bug](https://github.com/Andres-GP/gapless/issues/new/choose)

</div>

> **Beta.** Colpensiones' own report is read in the browser, without AI. Private funds and unusual layouts fall back to the AI reader.

## The problem

In Colombia your pension depends on the weeks you contributed. Those weeks live in a PDF from Colpensiones or your private fund, the _historia laboral_, and it is common for months to be missing: an employer that didn't pay, a job reported under the wrong ID, a period lost when records moved between systems.

Most people find out when they try to retire, decades after the fact, when the proof is gone. The pension reform takes effect on **1 April 2027**, and fixing the record before that date matters.

Reading the PDF yourself is tedious. Paying a lawyer to do it is expensive. There was no free tool.

## What Gapless does

1. **Reads your _historia laboral_ PDF.** In your browser: the file never leaves your device.
2. **Rebuilds your timeline** month by month, counting weeks the way the system does.
3. **Finds the problems and says why:** gaps, short months, jobs you remember that the record doesn't show, and months your employer reported that were never counted, with the cause read from the report's own observations.
4. **Tells you what it costs you:** the weeks you still need, the month you could retire, and how many months earlier it is if the gaps are corrected. It also checks whether you reach the 750 or 900 weeks that keep you under the current rules when the reform starts.
5. **Tells you what to do:** a letter that asks for the right thing in each case, which correction form applies and which documents prove each period.
6. **Follows up:** the day the answer is due, in Colombian working days, and a tutela if it never comes.

## How it works

```
apps/web          Next.js app. Reads the PDF locally and renders the timeline.
packages/core     The engine. Pure, deterministic TypeScript with no I/O.
packages/ai       Provider-agnostic AI layer: redaction, validated extraction, the agent, tracing.
packages/evals    Synthetic histories with planted errors, and the evaluations that run on them.
```

The engine follows the rules of the Colombian system:

- A full month counts as **30 days**, whatever its length (PILA convention). Weeks = days ÷ 7.
- **Simultaneous jobs count once.** Two employers in the same month add to your contribution base, not to your weeks.
- **Every finding cites its source row**, so you can check it against the PDF.
- **Retirement rules cite their source.** Ages, weeks per year (they go down for women until 2036) and the reform transition live in [`retirement.ts`](packages/core/src/retirement.ts), next to the law or ruling they come from.
- Periods before 1995 use correction form 2; from 1995, form 3.

Reading follows a **deterministic first, AI as fallback** pipeline:

1. The PDF is turned into text in the browser (pdf.js). Colpensiones files are protected with the ID number; the password never leaves the page.
2. A table reader parses the rows and checks them against the total weeks the document states. If they match, no model is involved at all.
3. Only if they don't, the user is offered AI reading. Personal data is redacted **in the browser** and the exact text that would be sent is shown, with every replacement highlighted, before anything leaves.
4. Whatever the reader, counting weeks and finding gaps is deterministic code, so the numbers are always reproducible.

## The AI layer

AI does the two things code can't do well, and nothing else: reading messy documents and explaining results in plain Spanish.

| Piece                    | What it does                                                                                                                                                                                                |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Provider-agnostic**    | One `Llm` interface. Runs on Gemini's free tier, or fully offline on a local model through Ollama or LM Studio.                                                                                             |
| **Redaction first**      | Names, ID numbers, phones, e-mails and salaries are replaced with tokens before any text reaches a model, and restored on the device.                                                                       |
| **Validated extraction** | Output is constrained by a JSON Schema and validated with Zod. The rows are then checked against the total weeks the document itself states; on a mismatch the model gets the discrepancy back and retries. |
| **Tool-using agent**     | The agent works on structured data from deterministic tools, never on the raw document, which leaves little room for prompt injection. It drafts the correction request with personal data as placeholders. |
| **Grounding check**      | Every number in the agent's answer must come from a tool result. Invented numbers are sent back once; if they persist, the answer is flagged in the UI.                                                     |
| **Tracing**              | Tokens, latency, cost and failures for every call, kept in memory and shown to the user, never sent to a third party.                                                                                       |
| **Retries**              | Rate limits and overload (429/5xx) are retried with exponential backoff and jitter; other errors fail fast. Found by the first real eval run, which lost 4 of 10 documents to them.                         |
| **Pinned model**         | `gemini-3.5-flash-lite`, pinned so evaluation runs stay comparable. Changing it is a deliberate, evaluated decision.                                                                                        |

## Evaluation

| Suite      | What it measures                                                                                                                       | When it runs                                                                          |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Engine     | Precision and recall of every finding type on synthetic histories with planted errors                                                  | Every push, as a regression gate                                                      |
| Extraction | Row accuracy, end-to-end problem recall, self-check pass rate, retries, tokens and latency of a real model reading synthetic documents | On demand ([AI evals workflow](.github/workflows/evals.yml)), to save free-tier quota |

Latest engine run, 500 synthetic histories: **100% precision and recall** on 907 gaps, 907 missing-employer periods and 514 short months. Latest extraction run, `gemini-3.5-flash-lite` on 10 synthetic documents: **100% row precision and recall, 100% of planted problems found end to end, 0 false alarms**, ~13 s per document, $0 on the free tier. The first run scored 64% recall because provider errors were swallowed; the eval caught it, and retries fixed it.

```bash
pnpm --filter @gapless/evals eval:engine
GEMINI_API_KEY=... pnpm --filter @gapless/evals eval:extraction
LOCAL_BASE_URL=http://localhost:11434/v1 LOCAL_MODEL=qwen3 pnpm --filter @gapless/evals eval:extraction
```

## Observability

Every model call is traced (calls, tokens, latency, failures, guardrail result)
and shown to the user in the UI. In production the same trace also goes to a
self-hosted [Langfuse](https://langfuse.com) on Oracle Cloud's free tier
([faro](https://github.com/Andres-GP/faro)), as OpenTelemetry spans sent after
the response with a 3 second timeout. If Langfuse is down, nothing changes for
the user.

**Only counts and timings leave.** The exporter gets no input, no output and no
tool arguments, so no part of a pension record ever reaches it.

Set `LANGFUSE_BASE_URL`, `LANGFUSE_PUBLIC_KEY`, `LANGFUSE_SECRET_KEY` and
`LANGFUSE_PROJECT_ID` to turn it on. Without them nothing is sent.

## Privacy

Pension records contain your ID, salaries and employers. Gapless is built so that none of that reaches a server:

- The PDF is parsed in the browser and never uploaded. A strict Content-Security-Policy limits the page to talking to its own API.
- The optional AI step only receives redacted text, and the user sees it first. The server redacts again as defense in depth, and stores and logs nothing.
- The assistant receives employers, months and days only, never the document.
- API routes are validated with Zod and rate-limited, so the free-tier key can't be used as a general proxy.
- No accounts, cookies or analytics. Self-host with your own key, or with a local model, by setting `GEMINI_API_KEY` (see [`apps/web/.env.example`](apps/web/.env.example)).

## Development

Requires Node 22 and pnpm.

```bash
pnpm install
pnpm dev         # web app on http://localhost:3000
pnpm test        # all tests, with coverage
pnpm lint        # ESLint, strict type-checked rules
pnpm typecheck
pnpm build
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for the branch model and commit conventions.

## En español

**Gapless** revisa tu historia laboral, de Colpensiones o de tu fondo privado, y encuentra las semanas que te faltan: huecos, meses incompletos y empleos que recuerdas pero que no aparecen. Lee el reporte de Colpensiones y te dice por qué no contó cada mes: si tu empresa no pagó, si el aporte quedó en otro fondo o si se usó para otro mes. Con tu edad calcula cuándo te podrías pensionar y cuánto lo adelantas si te corrigen los huecos. Te arma la carta para pedir la corrección y te dice qué documentos llevar. Todo pasa en tu navegador: tu PDF nunca sale de tu computador. La reforma pensional entra en vigor el 1 de abril de 2027, así que conviene revisarla antes.

> Gapless es una herramienta informativa y no reemplaza la asesoría de Colpensiones, de tu fondo ni de un abogado.

## License

[MIT](LICENSE)
