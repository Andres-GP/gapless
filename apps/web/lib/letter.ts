/**
 * Fills the letter's placeholders ([NOMBRE], [CEDULA], ...) with what the person types, and turns
 * the letter into a .docx, a .pdf or plain text. Everything runs in the browser: personal data
 * never leaves it, and the template the assistant sees keeps its placeholders.
 */

export interface LetterData {
  entity: string;
  city: string;
  name: string;
  id: string;
  address: string;
  phone: string;
  email: string;
}

export const EMPTY_DATA: LetterData = {
  entity: "COLPENSIONES",
  city: "",
  name: "",
  id: "",
  address: "",
  phone: "",
  email: "",
};

/** Where each pension can be filed. Private funds take it through their own channels. */
export const ENTITIES = [
  { value: "COLPENSIONES", label: "Colpensiones" },
  { value: "PORVENIR S.A.", label: "Porvenir" },
  { value: "PROTECCIÓN S.A.", label: "Protección" },
  { value: "COLFONDOS S.A.", label: "Colfondos" },
  { value: "SKANDIA S.A.", label: "Skandia" },
] as const;

const FIELDS: readonly (readonly [placeholder: string, key: keyof LetterData | "date"])[] = [
  ["ENTIDAD", "entity"],
  ["CIUDAD", "city"],
  ["FECHA", "date"],
  ["NOMBRE", "name"],
  ["CEDULA", "id"],
  ["DIRECCION", "address"],
  ["TELEFONO", "phone"],
  ["CORREO", "email"],
];

const MONTHS = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

/** "24 de diciembre de 2026". */
export function longDate(d: Date): string {
  return `${String(d.getDate())} de ${MONTHS[d.getMonth()] ?? ""} de ${String(d.getFullYear())}`;
}

function values(data: LetterData, date: string): [string, string][] {
  return FIELDS.map(([p, k]) => [p, (k === "date" ? date : data[k]).trim()]);
}

/** Puts the person's data where the placeholders are. Empty fields keep their placeholder. */
export function fillLetter(template: string, data: LetterData, date: string): string {
  let out = template;
  for (const [p, v] of values(data, date)) if (v) out = out.replaceAll(`[${p}]`, () => v);
  return out;
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * The inverse of fillLetter, for edits made in the filled text: whole-word occurrences of each
 * value go back to their placeholder, longest first, so later changes to a field still apply.
 */
export function unfillLetter(text: string, data: LetterData, date: string): string {
  const pairs = values(data, date)
    .filter(([, v]) => v.length >= 3)
    .sort((a, b) => b[1].length - a[1].length);
  let out = text;
  for (const [p, v] of pairs)
    out = out.replace(
      new RegExp(`(?<![\\p{L}\\p{N}])${escape(v)}(?![\\p{L}\\p{N}])`, "gu"),
      `[${p}]`,
    );
  return out;
}

/** Placeholders still in the text, e.g. ["DIRECCION"]. */
export function missingFields(text: string): string[] {
  return [...new Set([...text.matchAll(/\[([A-Z]+)\]/g)].map((m) => m[1] ?? ""))].filter((p) =>
    FIELDS.some(([f]) => f === p),
  );
}

/* ---------- .docx: a minimal WordprocessingML package in a stored (uncompressed) zip ---------- */

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

export function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of bytes) c = (CRC_TABLE[(c ^ b) & 0xff] ?? 0) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function zip(files: readonly { name: string; data: Uint8Array }[]): Uint8Array<ArrayBuffer> {
  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name);
    const crc = crc32(f.data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, f.data.length, true);
    local.setUint32(22, f.data.length, true);
    local.setUint16(26, name.length, true);
    chunks.push(new Uint8Array(local.buffer), name, f.data);
    const dir = new DataView(new ArrayBuffer(46));
    dir.setUint32(0, 0x02014b50, true);
    dir.setUint16(4, 20, true);
    dir.setUint16(6, 20, true);
    dir.setUint32(16, crc, true);
    dir.setUint32(20, f.data.length, true);
    dir.setUint32(24, f.data.length, true);
    dir.setUint16(28, name.length, true);
    dir.setUint32(42, offset, true);
    central.push(new Uint8Array(dir.buffer), name);
    offset += 30 + name.length + f.data.length;
  }
  const size = central.reduce((n, c) => n + c.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, size, true);
  end.setUint32(16, offset, true);
  const all = [...chunks, ...central, new Uint8Array(end.buffer)];
  const out = new Uint8Array(all.reduce((n, c) => n + c.length, 0));
  let at = 0;
  for (const c of all) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}

const xml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function letterDocx(text: string): Uint8Array<ArrayBuffer> {
  const enc = new TextEncoder();
  const run =
    '<w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/><w:sz w:val="22"/></w:rPr>';
  const paragraphs = text
    .split("\n")
    .map((line) =>
      line
        ? `<w:p><w:pPr><w:spacing w:after="0" w:line="300" w:lineRule="auto"/></w:pPr><w:r>${run}<w:t xml:space="preserve">${xml(line)}</w:t></w:r></w:p>`
        : '<w:p><w:pPr><w:spacing w:after="0"/></w:pPr></w:p>',
    )
    .join("");
  const document = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${paragraphs}<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  return zip([
    {
      name: "[Content_Types].xml",
      data: enc.encode(
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
      ),
    },
    {
      name: "_rels/.rels",
      data: enc.encode(
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
      ),
    },
    { name: "word/document.xml", data: enc.encode(document) },
  ]);
}

/* ---------- .pdf: one Helvetica text stream per page, wrapped with the font's real widths ---------- */

// Helvetica advance widths for ASCII 32..126, in 1/1000 em (from the standard AFM).
const WIDTHS = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556,
  556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667,
  611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667,
  667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500,
  222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];

// Characters outside Latin-1 that WinAnsiEncoding still has.
const WIN_ANSI: Record<string, number> = {
  "€": 0x80,
  "…": 0x85,
  "‘": 0x91,
  "’": 0x92,
  "“": 0x93,
  "”": 0x94,
  "•": 0x95,
  "–": 0x96,
  "—": 0x97,
};

function winAnsi(ch: string): number {
  const code = ch.codePointAt(0) ?? 63;
  if (code < 0x80 || (code >= 0xa0 && code <= 0xff)) return code;
  return WIN_ANSI[ch] ?? 63;
}

function charWidth(ch: string): number {
  const base = ch.normalize("NFD")[0] ?? ch;
  const code = base.codePointAt(0) ?? 63;
  if (code >= 32 && code <= 126) return WIDTHS[code - 32] ?? 556;
  if (ch === "¿") return 611;
  if (ch === "¡") return 333;
  return 556;
}

function wrap(line: string, maxWidth: number, size: number): string[] {
  const width = (s: string) => {
    let n = 0;
    for (const c of s) n += charWidth(c);
    return (n * size) / 1000;
  };
  const out: string[] = [];
  let current = "";
  for (const word of line.split(" ")) {
    const next = current ? `${current} ${word}` : word;
    if (current && width(next) > maxWidth) {
      out.push(current);
      current = word;
    } else current = next;
  }
  out.push(current);
  return out;
}

function pdfString(s: string): string {
  let out = "";
  for (const ch of s) {
    const b = winAnsi(ch);
    if (ch === "(" || ch === ")" || ch === "\\") out += `\\${ch}`;
    else if (b < 32 || b > 126) out += `\\${b.toString(8).padStart(3, "0")}`;
    else out += ch;
  }
  return `(${out})`;
}

export function letterPdf(text: string): Uint8Array<ArrayBuffer> {
  const [W, H, M, SIZE, LEAD] = [612, 792, 72, 11, 16];
  const lines = text.split("\n").flatMap((l) => wrap(l, W - 2 * M, SIZE));
  const perPage = Math.floor((H - 2 * M) / LEAD);
  const pages: string[][] = [];
  for (let i = 0; i < lines.length; i += perPage) pages.push(lines.slice(i, i + perPage));

  const objects: string[] = [];
  const kids = pages.map((_, i) => `${String(4 + i * 2)} 0 R`).join(" ");
  objects.push("<< /Type /Catalog /Pages 2 0 R >>");
  objects.push(`<< /Type /Pages /Kids [${kids}] /Count ${String(pages.length)} >>`);
  objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  for (const [i, page] of pages.entries()) {
    const body = `BT /F1 ${String(SIZE)} Tf ${String(LEAD)} TL ${String(M)} ${String(H - M - SIZE)} Td ${page.map((l) => `${pdfString(l)} Tj T*`).join(" ")} ET`;
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${String(W)} ${String(H)}] /Resources << /Font << /F1 3 0 R >> >> /Contents ${String(5 + i * 2)} 0 R >>`,
    );
    objects.push(`<< /Length ${String(body.length)} >>\nstream\n${body}\nendstream`);
  }
  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  for (const [i, o] of objects.entries()) {
    offsets.push(pdf.length);
    pdf += `${String(i + 1)} 0 obj\n${o}\nendobj\n`;
  }
  const xref = pdf.length;
  pdf += `xref\n0 ${String(objects.length + 1)}\n0000000000 65535 f \n`;
  for (const o of offsets) pdf += `${String(o).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer\n<< /Size ${String(objects.length + 1)} /Root 1 0 R >>\nstartxref\n${String(xref)}\n%%EOF\n`;
  // Every byte above 126 was escaped, so the string is plain ASCII.
  return new TextEncoder().encode(pdf);
}

export type LetterFormat = "docx" | "pdf" | "txt";

const MIME: Record<LetterFormat, string> = {
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  pdf: "application/pdf",
  txt: "text/plain;charset=utf-8",
};

export function letterFile(text: string, format: LetterFormat): Blob {
  const bytes: BlobPart =
    format === "docx" ? letterDocx(text) : format === "pdf" ? letterPdf(text) : text;
  return new Blob([bytes], { type: MIME[format] });
}
