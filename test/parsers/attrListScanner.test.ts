import assert from "node:assert/strict";
import { test } from "node:test";
import { parseGlossaryEntries, parseHeadings } from "../../src/parsers/attrListScanner";

test("parseHeadings: explicit attr_list id", () => {
  const text = "## Configuration {: #config }\n\nSome text.\n";
  const [entry] = parseHeadings(text, "docs/section1.md");
  assert.equal(entry.id, "config");
  assert.equal(entry.text, "Configuration");
  assert.equal(entry.explicit, true);
  assert.equal(entry.line, 1);
});

test("parseHeadings: falls back to an auto slug when no attr_list id is present", () => {
  const text = "## Project Overview & Files Supplied\n";
  const [entry] = parseHeadings(text, "docs/section1.md");
  assert.equal(entry.id, "project-overview-files-supplied");
  assert.equal(entry.explicit, false);
});

test("parseHeadings: dedupes repeated headings on the same page like toc's own slugifier", () => {
  const text = "## Overview\n\nSome text.\n\n## Overview\n";
  const [first, second] = parseHeadings(text, "docs/section1.md");
  assert.equal(first.id, "overview");
  assert.equal(second.id, "overview_1");
});

test("parseHeadings: ignores headings inside fenced code blocks", () => {
  const text = "```markdown\n## Not a real heading\n```\n\n## Real heading\n";
  const entries = parseHeadings(text, "docs/section1.md");
  assert.equal(entries.length, 1);
  assert.equal(entries[0].text, "Real heading");
});

test("parseHeadings: ignores '#'-led lines inside an HTML comment block (the copyright header convention)", () => {
  const text = [
    "<!--",
    "# Copyright (c) 2025-2026 Mark Buckwell and contributors",
    "# SPDX-License-Identifier: MIT",
    "-->",
    "",
    "# Real heading",
  ].join("\n");
  const entries = parseHeadings(text, "docs/index.md");
  assert.equal(entries.length, 1);
  assert.equal(entries[0].text, "Real heading");
});

test("parseHeadings: strips a class-only attr_list block (no id) from the displayed text", () => {
  const text = "# Cover Page {.unnumbered .unlisted .hidden}\n";
  const [entry] = parseHeadings(text, "docs/index.md");
  assert.equal(entry.text, "Cover Page");
  assert.equal(entry.explicit, false);
});

test("parseGlossaryEntries: reads the docs/acronyms.md attr_list convention", () => {
  const text = [
    "**CI/CD** - Continuous Integration/Continuous Deployment. See the [glossary](glossary.md#cicd-def) for what this means in practice.",
    '{: #ci-cd .acronym data-term="CI/CD" }',
    "",
    "**CSS** - Cascading Style Sheets.",
    '{: #css .acronym data-term="CSS" }',
  ].join("\n");
  const entries = parseGlossaryEntries(text, "docs/acronyms.md");
  assert.equal(entries.length, 2);
  assert.equal(entries[0].id, "ci-cd");
  assert.equal(entries[0].kind, "acronym");
  assert.equal(entries[0].term, "CI/CD");
  assert.match(entries[0].definition, /^\*\*CI\/CD\*\*/);
  assert.equal(entries[1].id, "css");
});

test("parseGlossaryEntries: reads the docs/glossary.md convention", () => {
  const text = [
    "**Version control** - A system for recording changes to a set of files over time.",
    '{: #version-control-def .glossary data-term="Version control" }',
  ].join("\n");
  const [entry] = parseGlossaryEntries(text, "docs/glossary.md");
  assert.equal(entry.id, "version-control-def");
  assert.equal(entry.kind, "glossary");
  assert.equal(entry.term, "Version control");
});
