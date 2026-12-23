import { describe, expect, it } from "vitest";
import { EXTRACTION_SCHEMA, extractContributions } from "../src/index.js";
import { ScriptedLlm } from "./fake.js";

const rows = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    employer: "ACME S.A.S.",
    employerId: null,
    year: 2020,
    month: i + 1,
    days: 30,
  }));
const json = (n: number, stated: number | null = null) =>
  JSON.stringify({ rows: rows(n), statedTotalWeeks: stated });

describe("extractContributions", () => {
  it("returns validated rows and passes the self-check", async () => {
    const llm = new ScriptedLlm([json(7, 30)]);
    const result = await extractContributions(llm, "C.C. 1.020.345.678 ...");
    expect(result.contributions).toHaveLength(7);
    expect(result.check).toEqual({ expectedWeeks: 30, extractedWeeks: 30, passed: true });
    expect(llm.requests[0]?.jsonSchema).toBe(EXTRACTION_SCHEMA);
    expect(llm.requests[0]?.temperature).toBe(0);
  });

  it("never sends personal data to the model", async () => {
    const llm = new ScriptedLlm([json(1)]);
    await extractContributions(llm, "C.C. 1.020.345.678  IBC $1.300.000", {
      redaction: { known: ["Ana Ruiz"] },
    });
    const sent = JSON.stringify(llm.requests[0]?.messages);
    expect(sent).not.toContain("1.020.345.678");
    expect(sent).not.toContain("1.300.000");
  });

  it("feeds the discrepancy back and retries", async () => {
    const llm = new ScriptedLlm([json(6), json(7)]);
    const result = await extractContributions(llm, "doc", { expectedTotalWeeks: 30 });
    expect(result.attempts).toBe(2);
    expect(result.check.passed).toBe(true);
    const feedback = llm.requests[1]?.messages.at(-1);
    expect(feedback).toMatchObject({ role: "user" });
    expect(JSON.stringify(feedback)).toContain("25.71 weeks");
  });

  it("reports a failed check after the last attempt instead of hiding it", async () => {
    const llm = new ScriptedLlm([json(6), json(6)]);
    const result = await extractContributions(llm, "doc", { expectedTotalWeeks: 30 });
    expect(result.check.passed).toBe(false);
    expect(result.attempts).toBe(2);
  });

  it("asks again when the JSON is invalid, and gives up eventually", async () => {
    const ok = await extractContributions(new ScriptedLlm(["not json", json(1)]), "doc");
    expect(ok.check.passed).toBeNull();
    expect(ok.contributions[0]).toMatchObject({ employer: "ACME S.A.S.", source: "ai-extraction" });
    await expect(
      extractContributions(new ScriptedLlm(['{"rows": "nope"}', "{}"]), "doc"),
    ).rejects.toThrow(/valid extraction/);
  });

  it("keeps employer ids and restores redacted employer names", async () => {
    const llm = new ScriptedLlm([
      JSON.stringify({
        rows: [{ employer: "[PERSONAL_1] SAS", employerId: "900", year: 2021, month: 1, days: 30 }],
        statedTotalWeeks: null,
      }),
    ]);
    const result = await extractContributions(llm, "Ana Ruiz SAS", {
      redaction: { known: ["Ana Ruiz"] },
    });
    expect(result.contributions[0]).toMatchObject({ employer: "Ana Ruiz SAS", employerId: "900" });
  });
});
