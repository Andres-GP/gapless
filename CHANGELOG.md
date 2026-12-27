# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.8.0] - 2026-12-27

### Added

- "¿Cuánto te falta para pensionarte?": weeks left, the month you could retire and how many months earlier it is with the gaps you marked, for Colpensiones and private funds.
- Warns when the marked gaps decide whether you keep the current rules on 1 April 2027 (750 weeks for women, 900 for men).
- Reads Colpensiones' real report ("Reporte de semanas cotizadas en pensiones") in the browser, without AI: the three detail tables, wrapped names and observations, and the total printed on it.
- Says why a reported month did not count (employer debt, payment used for another month, money in another fund, job not registered, and others), from the report's own observation.
- The letter asks for something different for each cause, with the rule that supports it.
- "¿Ya la radicaste?": due date in Colombian working days, a calendar reminder and, if nobody answers, a tutela for the right to an answer.
- Shows the extra weeks from counting calendar days (Corte Suprema, SL138-2024).
- FAQ on the two meanings of "semanas que faltan" and on using ChatGPT instead.

### Changed

- Months before 1995 count calendar days, as the report does.
- Copy separates weeks worked but not recorded from weeks still to contribute.

## [0.7.3] - 2026-12-25

### Fixed

- Adding a remembered job no longer crashes the page in Safari and Firefox, where the month field is a plain text box.
- The number check reads "1.324,29" as one number, so totals above 1,000 weeks are not flagged as made up.
- A history with only short months is no longer described as complete.
- A remembered job matches its printed name when all its words appear in it ("Andina" and "COMERCIALIZADORA ANDINA S.A.S.").
- Months another employer paid in full are no longer drawn as "sin aportes".
- A gap that crosses January 1995 asks for both correction forms.
- The review step shows the whole text that would be sent, not the first 4,000 characters.
- Redaction no longer swallows the line after an ID number, and finds the name with other spacing or accents.
- The table reader also accepts columns separated by spaces or tabs, when the rows add up to the stated total.
- The assistant's bold text and headings are rendered instead of showing the marks.

## [0.7.2] - 2026-12-24

### Fixed

- Inputs inside a ringed box no longer show a second focus outline.

## [0.7.1] - 2026-12-24

### Changed

- Copy says it works with private pension funds (Porvenir, Protección, Colfondos, Skandia), with a FAQ for them.
- The formularios 2 and 3 hint only shows when the letter goes to Colpensiones.

## [0.7.0] - 2026-12-24

### Added

- "Tus datos" form that fills the letter (name, cédula, city, address, phone, email) and today's date, in the browser only.
- The letter can go to Colpensiones, Porvenir, Protección, Colfondos or Skandia ("Señores de …").
- Download as Word (.docx), PDF or text, generated client-side.
- Filing steps point to the Colpensiones sede electrónica; email is not an official channel.

## [0.6.0] - 2026-12-24

### Added

- The correction letter is editable in place. Copy and Download use your edited version.
- If the selection or the assistant changes the letter after you edited it, you choose between the new letter and yours. "Volver a la original" undoes your edits.
- Nothing is stored: the letter only lives in the page.

## [0.5.1] - 2026-12-24

### Fixed

- The AI features showed as off on statically rendered pages: Turborepo's strict env mode hid `GEMINI_API_KEY` from the build. The build task now declares the env vars it reads.
- The Gemini API key is trimmed before use, so a stray newline from pasting it no longer breaks the request header.

## [0.5.0] - 2026-12-24

### Added

- Traces to a self-hosted Langfuse ([faro](https://github.com/Andres-GP/faro)) as OpenTelemetry spans, sent after the response, fail-open with a 3 second timeout.
- Only counts, timings and tool names leave: no input, output or tool arguments, so no pension data.
- Guardrail and extraction self-check sent as scores. Off unless `LANGFUSE_*` is set.

## [0.4.0] - 2026-12-24

### Changed

- Warm dark redesign: espresso surfaces, apricot actions, softened signal colors, same guided flow.
