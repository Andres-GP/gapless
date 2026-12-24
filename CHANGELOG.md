# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [0.5.0] - 2026-12-24

### Added

- Traces to a self-hosted Langfuse ([faro](https://github.com/Andres-GP/faro)) as OpenTelemetry spans, sent after the response, fail-open with a 3 second timeout.
- Only counts, timings and tool names leave: no input, output or tool arguments, so no pension data.
- Guardrail and extraction self-check sent as scores. Off unless `LANGFUSE_*` is set.

## [0.4.0] - 2026-12-24

### Changed

- Warm dark redesign: espresso surfaces, apricot actions, softened signal colors, same guided flow.
