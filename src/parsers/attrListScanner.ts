import { GlossaryEntry, HeadingEntry } from "../types";
import { dedupeSlug, slugify } from "./headingSlug";

// Matches `## Heading text {: #custom-id ... }` or a class-only block with
// no id, e.g. `# Cover Page {.unnumbered .unlisted .hidden}` (confirmed in
// docs/index.md) - either way, group 3 is the raw attr block content (if
// any), stripped from the displayed heading text; an explicit id is then
// pulled from it separately, since attr_list's `{: ... }` and `{...}`
// (class-only, no colon) shapes both need the trailing block removed but
// only the former necessarily carries an id.
const HEADING_RE = /^(#{1,6})\s+(.+?)(?:\s*\{:?\s*([^}]*)\})?\s*$/;
const HEADING_ID_RE = /#([\w-]+)/;

// Matches the attr_list line that follows a references.md/acronyms.md/
// glossary.md entry, e.g. `{: #cicd-def .glossary data-term="CI/CD" }` -
// confirmed directly against docs/acronyms.md and docs/glossary.md.
const GLOSSARY_ATTR_RE =
  /^\{:\s*#([\w-]+)\s+\.(acronym|glossary)\s+data-term="([^"]*)"[^}]*\}\s*$/;

export function parseHeadings(text: string, file: string): HeadingEntry[] {
  const entries: HeadingEntry[] = [];
  const seenSlugs = new Map<string, number>();
  const lines = text.split(/\r?\n/);
  let inFence = false;
  let inComment = false;

  lines.forEach((line, index) => {
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      return;
    }
    if (inFence) {
      return;
    }
    // Copyright header blocks (`<!--\n# Copyright ...\n-->`) use `#`-led
    // lines that look exactly like Markdown headings but aren't -
    // confirmed directly in docs/index.md and every docs/*.md page's own
    // front matter. Skip anything between an opening `<!--` and its `-->`.
    if (inComment) {
      if (line.includes("-->")) {
        inComment = false;
      }
      return;
    }
    if (line.includes("<!--")) {
      if (!line.includes("-->")) {
        inComment = true;
      }
      return;
    }

    const match = HEADING_RE.exec(line);
    if (!match) {
      return;
    }
    const [, , rawText, attrBlock] = match;
    const text = rawText.trim();
    const idMatch = attrBlock ? HEADING_ID_RE.exec(attrBlock) : null;
    if (idMatch) {
      entries.push({ id: idMatch[1], text, file, line: index + 1, explicit: true });
    } else {
      const id = dedupeSlug(slugify(text), seenSlugs);
      entries.push({ id, text, file, line: index + 1, explicit: false });
    }
  });

  return entries;
}

export function parseGlossaryEntries(text: string, file: string): GlossaryEntry[] {
  const entries: GlossaryEntry[] = [];
  const lines = text.split(/\r?\n/);

  for (let i = 0; i < lines.length; i++) {
    const match = GLOSSARY_ATTR_RE.exec(lines[i]);
    if (!match) {
      continue;
    }
    const [, id, kind, term] = match;
    let definitionLine = i - 1;
    while (definitionLine >= 0 && lines[definitionLine].trim() === "") {
      definitionLine--;
    }
    const definition = definitionLine >= 0 ? lines[definitionLine].trim() : "";
    entries.push({
      id,
      term,
      kind: kind as "acronym" | "glossary",
      definition,
      file,
      line: i + 1,
    });
  }

  return entries;
}
