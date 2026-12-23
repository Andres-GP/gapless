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

/** Group text items into lines by their vertical position, left to right. */
export function itemsToLines(items: readonly TextItem[]): string[] {
  const rows = new Map<number, { x: number; s: string }[]>();
  for (const it of items) {
    if (!it.str.trim()) continue;
    const y = Math.round((it.transform[5] ?? 0) / 2) * 2;
    const row = rows.get(y) ?? [];
    row.push({ x: it.transform[4] ?? 0, s: it.str.trim() });
    rows.set(y, row);
  }
  return [...rows.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([, row]) =>
      row
        .sort((a, b) => a.x - b.x)
        .map((r) => r.s)
        .join("  "),
    );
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
