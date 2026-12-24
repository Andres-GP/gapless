# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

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
