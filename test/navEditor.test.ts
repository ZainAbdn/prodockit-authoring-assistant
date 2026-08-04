import assert from "node:assert/strict";
import { test } from "node:test";
import {
  findNavSections,
  insertNewTopLevelSection,
  insertPageIntoSection,
} from "../src/util/navEditor";

// Exact shape confirmed directly against this repo's own zensical.toml
// (lines 58-77) - including its real inconsistency: "Cover"'s only item
// has a trailing comma, "Assignment"/"Appendixes"' last items don't.
const REAL_NAV = [
  "nav = [",
  '  {"Cover" = [',
  '    "index.md",',
  "  ]},",
  '  {"Originality" = [',
  '    {"1. Originality & AI Use" = "originality.md"}',
  "  ]},",
  '  {"Assignment" = [',
  '    {"2. Section" = "section1.md"},',
  '    {"3. Section" = "section2.md"},',
  '    {"4. Section" = "section3.md"},',
  '    {"5. Section" = "section4.md"}',
  "  ]},",
  '  {"Appendixes" = [',
  '    {"Appendix A. Acronyms" = "acronyms.md"},',
  '    {"Appendix B. Glossary" = "glossary.md"},',
  '    {"Appendix C. References" = "references.md"},',
  '    {"Appendix D. Bibliography" = "bibliography.md"}',
  "  ]}",
  "]",
].join("\n");

test("findNavSections: finds all four real top-level sections by name", () => {
  const sections = findNavSections(REAL_NAV);
  assert.deepEqual(
    sections.map((s) => s.name),
    ["Cover", "Originality", "Assignment", "Appendixes"]
  );
});

test("insertPageIntoSection: adds a trailing comma to a last item that didn't have one (Assignment)", () => {
  const result = insertPageIntoSection(REAL_NAV, "Assignment", "6. Section", "section5.md");
  const lines = result.split("\n");
  const section4Line = lines.find((l) => l.includes("section4.md"))!;
  assert.match(section4Line, /,\s*$/);
  const newLine = lines.find((l) => l.includes("section5.md"))!;
  assert.equal(newLine.trim(), '{"6. Section" = "section5.md"}');
  // New line lands immediately after the (now comma-terminated) last item,
  // still before the section's own closing "]},".
  const newIndex = lines.indexOf(newLine);
  assert.equal(lines[newIndex - 1], section4Line);
});

test("insertPageIntoSection: doesn't double up a comma that's already there (Cover)", () => {
  const result = insertPageIntoSection(REAL_NAV, "Cover", "New Cover Item", "extra.md");
  const lines = result.split("\n");
  const indexLine = lines.find((l) => l.includes("index.md"))!;
  assert.equal(indexLine.match(/,/g)?.length, 1);
});

test("insertPageIntoSection: throws a clear error for an unknown section name", () => {
  assert.throws(() => insertPageIntoSection(REAL_NAV, "Nonexistent", "T", "f.md"), /not found/);
});

test("insertPageIntoSection: result still balances every bracket/brace (stays syntactically plausible TOML)", () => {
  const result = insertPageIntoSection(REAL_NAV, "Appendixes", "Appendix E. Extra", "extra.md");
  const opens = (result.match(/\[/g) || []).length;
  const closes = (result.match(/\]/g) || []).length;
  const braceOpens = (result.match(/\{/g) || []).length;
  const braceCloses = (result.match(/\}/g) || []).length;
  assert.equal(opens, closes);
  assert.equal(braceOpens, braceCloses);
});

test("insertNewTopLevelSection: adds a new group as the last top-level nav entry, comma-terminating the previous last group", () => {
  const result = insertNewTopLevelSection(REAL_NAV, "Extra Materials", "extra.md");
  const lines = result.split("\n");

  // "Appendixes"' own closing line (the 4th of the original 4 groups)
  // must now end with a comma - it's no longer the last entry. The new
  // "Extra Materials" group's own close line is the 5th.
  const groupCloseLines = lines
    .map((l, i) => ({ l, i }))
    .filter(({ l }) => l.trim() === "]}" || l.trim() === "]},");
  assert.equal(groupCloseLines.length, 5);
  assert.match(lines[groupCloseLines[3].i], /,\s*$/);

  assert.ok(result.includes('{"Extra Materials" = ['));
  assert.ok(result.includes('"extra.md",'));

  const opens = (result.match(/\[/g) || []).length;
  const closes = (result.match(/\]/g) || []).length;
  assert.equal(opens, closes);
});
