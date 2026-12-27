/**
 * Turn a PDF into plain text, in the browser. The file is never uploaded.
 * Colpensiones PDFs are protected with the person's ID number, so a wrong or
 * missing password is reported separately from a broken file.
 */

export class PdfPasswordError extends Error {
  constructor(readonly incorrect: boolean) {
    super(incorrect ? "wrong password" : "password required");
  }
}

interface TextItem {
  str: string;
  transform: number[];
}

interface Row {
  y: number;
  cells: { x: number; y: number; s: string }[];
}

/** A row of a table whose name and observation can wrap above and below it. */
const isRecordRow = (row: Row) =>
  row.cells.length >= 6 &&
  (row.cells.some((c) => /^(?:19|20)\d{4}$/.test(c.s)) ||
    row.cells.filter((c) => /^\d{2}\/\d{2}\/\d{4}$/.test(c.s)).length === 2);

/** Farthest a wrapped line sits from its row, in points. Rows are about 15 apart. */
const WRAP = 6;

/**
 * Group text items into lines by their vertical position, left to right. Colpensiones wraps long
 * names and observations around the row they belong to, so those pieces go back to it.
 */
export function itemsToLines(items: readonly TextItem[]): string[] {
  const rows: Row[] = [];
  const cells = items
    .filter((it) => it.str.trim())
    .map((it) => ({ x: it.transform[4] ?? 0, y: it.transform[5] ?? 0, s: it.str.trim() }))
    .sort((a, b) => b.y - a.y || a.x - b.x);
  for (const cell of cells) {
    const row = rows.at(-1);
    if (row && row.y - cell.y <= 1.5) row.cells.push(cell);
    else rows.push({ y: cell.y, cells: [cell] });
  }

  const records = rows.filter(isRecordRow);
  const kept: Row[] = [];
  for (const row of rows) {
    const near = records
      .filter((r) => r !== row && Math.abs(r.y - row.y) <= WRAP)
      .sort((a, b) => Math.abs(a.y - row.y) - Math.abs(b.y - row.y))[0];
    if (near && row.cells.length <= 3 && !isRecordRow(row)) near.cells.push(...row.cells);
    else kept.push(row);
  }
  return kept.map((row) =>
    (isRecordRow(row) ? columns(row) : [...row.cells].sort((a, b) => a.x - b.x))
      .map((c) => c.s)
      .join("  "),
  );
}

/** Cells in reading order: id, whole name, numbers, whole observation. */
function columns(row: Row): Row["cells"] {
  const main = row.cells.filter((c) => Math.abs(c.y - row.y) <= 1.5);
  const byX = [...main].sort((a, b) => a.x - b.x);
  const anchor = byX.find((c) => /^(?:SI|NO|(?:19|20)\d{4}|\d{2}\/\d{2}\/\d{4})$/.test(c.s));
  const lastNumber = byX.findLast((c) => /^\d{1,5}$/.test(c.s));
  const start = anchor?.x ?? 0;
  const end = lastNumber?.x ?? Infinity;
  const group = (c: Row["cells"][number]) =>
    c.x < start ? (/^\d{5,}$/.test(c.s) ? 0 : 1) : c.x > end ? 3 : 2;
  return [...row.cells].sort((a, b) => {
    const g = group(a) - group(b);
    if (g !== 0) return g;
    return group(a) === 2 ? a.x - b.x : b.y - a.y || a.x - b.x;
  });
}

export async function pdfToText(data: ArrayBuffer, password?: string): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/build/pdf.worker.min.mjs",
    import.meta.url,
  ).toString();
  try {
    const task = pdfjs.getDocument({ data, ...(password ? { password } : {}) });
    const doc = await task.promise;
    const pages: string[] = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const content = await page.getTextContent();
      const items = content.items.filter((i): i is TextItem & typeof i => "str" in i);
      pages.push(itemsToLines(items).join("\n"));
    }
    await task.destroy();
    return pages.join("\n\n");
  } catch (error) {
    if (error instanceof Error && error.name === "PasswordException") {
      const code = (error as Error & { code?: number }).code;
      throw new PdfPasswordError(code === pdfjs.PasswordResponses.INCORRECT_PASSWORD);
    }
    throw error;
  }
}
