/**
 * Remove personal data before any text reaches a model.
 *
 * Pension records carry the person's name, ID number, salaries and contact data.
 * None of it is needed to read periods and days, so it is replaced with tokens
 * that can be restored locally, after the model has answered.
 */

export interface RedactOptions {
  /** Values to always remove, e.g. the person's name and ID typed in the app. */
  readonly known?: readonly string[];
  /** Replace money amounts too. On by default: salaries are not needed to count weeks. */
  readonly amounts?: boolean;
}

export interface Redacted {
  readonly text: string;
  /** token → original value, kept on the device. */
  readonly vault: ReadonlyMap<string, string>;
}

const PATTERNS: readonly [label: string, pattern: RegExp][] = [
  ["CORREO", /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g],
  // An ID number right after its label: "C.C. 1.234.567.890", "Identificación: 52123456".
  [
    "DOCUMENTO",
    /(?<=\b(?:c\.?\s?c\.?|c[eé]dula|identificaci[oó]n|documento)(?:\s*(?:no|n[°º]|n[uú]mero)\.?)?\s*[:#]?\s*)\d(?:[. ]?\d){5,11}/giu,
  ],
  // Colombian mobiles (3xx xxx xxxx) and +57 numbers.
  ["TELEFONO", /(?:\+57\s?)?\b3\d{2}[\s-]?\d{3}[\s-]?\d{4}\b/g],
];
const AMOUNT: RegExp = /\$\s?\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?|\b\d{1,3}(?:\.\d{3}){2,}\b/g;

function escape(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const ACCENTS: Record<string, string> = { a: "aá", e: "eé", i: "ií", o: "oó", u: "uúü", n: "nñ" };

/** A known value as a pattern: any spacing between words, with or without accents. */
function knownPattern(value: string): RegExp {
  const plain = value.trim().normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const body = plain
    .split(/\s+/)
    .map((w) => escape(w).replace(/[aeioun]/g, (c) => `[${ACCENTS[c] ?? c}]`))
    .join("\\s+");
  return new RegExp(body, "giu");
}

export function redact(input: string, options: RedactOptions = {}): Redacted {
  const vault = new Map<string, string>();
  const counters = new Map<string, number>();
  let text = input;
  const replaceWith = (label: string) => (match: string) => {
    const n = (counters.get(label) ?? 0) + 1;
    counters.set(label, n);
    const token = `[${label}_${String(n)}]`;
    vault.set(token, match);
    return token;
  };
  for (const value of options.known ?? []) {
    if (value.trim().length < 3) continue;
    text = text.replace(knownPattern(value), replaceWith("PERSONAL"));
  }
  for (const [label, pattern] of PATTERNS) text = text.replace(pattern, replaceWith(label));
  if (options.amounts ?? true) text = text.replace(AMOUNT, replaceWith("MONTO"));
  return { text, vault };
}

/** Put the original values back into a model's answer, on the device. */
export function restore(text: string, vault: ReadonlyMap<string, string>): string {
  let out = text;
  for (const [token, value] of vault) out = out.split(token).join(value);
  return out;
}
