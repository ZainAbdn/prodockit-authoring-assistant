import assert from "node:assert/strict";
import { test } from "node:test";
import { parseMacroUsages } from "../../src/parsers/macroUsageScanner";

test("parseMacroUsages: finds \\ref{} and \\autoref{} usages with correct id ranges", () => {
  const text = "See \\ref{config} and \\autoref{intro} for details.";
  const usages = parseMacroUsages(text, "docs/section1.md");
  assert.equal(usages.length, 2);

  const ref = usages.find((u) => u.macro === "ref");
  assert.equal(ref?.id, "config");
  assert.equal(text.slice(ref!.startChar, ref!.endChar), "config");

  const autoref = usages.find((u) => u.macro === "autoref");
  assert.equal(autoref?.id, "intro");
  assert.equal(text.slice(autoref!.startChar, autoref!.endChar), "intro");
});

test("parseMacroUsages: finds \\cite{} (single key, no comma/whitespace) and \\gls{}", () => {
  const text = "As shown by \\cite{skou2023}, the term \\gls{ci-cd} matters.";
  const usages = parseMacroUsages(text, "docs/section1.md");
  const cite = usages.find((u) => u.macro === "cite");
  assert.equal(cite?.id, "skou2023");
  const gls = usages.find((u) => u.macro === "gls");
  assert.equal(gls?.id, "ci-cd");
});

test("parseMacroUsages: tags \\citeref{} usages separately (inactive macro)", () => {
  const text = "\\citeref{old2020}";
  const [usage] = parseMacroUsages(text, "docs/references.md");
  assert.equal(usage.macro, "citeref");
  assert.equal(usage.id, "old2020");
});

test("parseMacroUsages: reports 1-indexed line numbers and per-line offsets across multiple lines", () => {
  const text = "line one\n\\ref{second-heading}\nline three";
  const [usage] = parseMacroUsages(text, "docs/section1.md");
  assert.equal(usage.line, 2);
  assert.equal(usage.startChar, "\\ref{".length);
});

test("parseMacroUsages: finds multiple usages on the same line independently", () => {
  const text = "\\ref{a} and \\ref{b}";
  const usages = parseMacroUsages(text, "docs/section1.md");
  assert.equal(usages.length, 2);
  assert.deepEqual(usages.map((u) => u.id), ["a", "b"]);
});
