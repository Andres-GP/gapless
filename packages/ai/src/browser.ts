/**
 * The parts of the AI layer that run on the user's device: redaction before any
 * text leaves the browser, and the letter template. No provider SDK is imported
 * here, so client bundles stay small.
 */
export { redact, restore, type RedactOptions, type Redacted } from "./redact.js";
export { correctionLetter, describeFinding } from "./agent.js";
