export interface NavSection {
  name: string;
  headerLine: number;
  closeLine: number;
  /** -1 if the section has no existing items yet. */
  lastItemLine: number;
  /** Leading whitespace new item lines should use, matched from a sibling item. */
  itemIndent: string;
}

// Matches a nav group header, e.g. `  {"Assignment" = [` - confirmed
// against zensical.toml's actual nav shape (a nested array of
// {"Section Name" = [ ...pages... ]} groups, not a flat list). This exact
// shape only appears in the nav definition in this file, so scanning the
// whole text for it (rather than also tracking the outer `nav = [`'s own
// depth) is "just enough, not a full TOML parser" - same philosophy as
// configReader.ts/bibScanner.ts.
const SECTION_HEADER_RE = /^(\s*)\{"([^"]+)"\s*=\s*\[\s*$/;

function countChar(line: string, char: string): number {
  return line.split(char).length - 1;
}

export function findNavSections(text: string): NavSection[] {
  const lines = text.split(/\r?\n/);
  const sections: NavSection[] = [];

  for (let i = 0; i < lines.length; i++) {
    const match = SECTION_HEADER_RE.exec(lines[i]);
    if (!match) {
      continue;
    }
    const [, , name] = match;
    let depth = 1;
    let lastItemLine = -1;
    let closeLine = -1;
    for (let j = i + 1; j < lines.length; j++) {
      depth += countChar(lines[j], "[") - countChar(lines[j], "]");
      if (depth <= 0) {
        closeLine = j;
        break;
      }
      if (lines[j].trim() !== "") {
        lastItemLine = j;
      }
    }
    if (closeLine === -1) {
      // Unclosed section - malformed nav, skip defensively rather than
      // guessing where it ends.
      continue;
    }
    const itemIndent =
      lastItemLine >= 0 ? /^(\s*)/.exec(lines[lastItemLine])![1] : `${match[1]}  `;
    sections.push({ name, headerLine: i, closeLine, lastItemLine, itemIndent });
  }

  return sections;
}

function ensureTrailingComma(line: string): string {
  return /,\s*$/.test(line) ? line : `${line},`;
}

/**
 * Adds `{"title" = "filename"}` as the last item inside an existing nav
 * section (found by name via findNavSections). Adds a trailing comma to
 * the previous last item if it doesn't already have one - the file's own
 * existing sections are inconsistent about this (some do, some don't;
 * both are valid TOML), so this always leaves a comma before the new item
 * rather than guessing which convention that particular section follows.
 */
export function insertPageIntoSection(
  text: string,
  sectionName: string,
  title: string,
  filename: string
): string {
  const section = findNavSections(text).find((s) => s.name === sectionName);
  if (!section) {
    throw new Error(`Nav section '${sectionName}' not found in zensical.toml`);
  }
  const lines = text.split(/\r?\n/);
  const newLine = `${section.itemIndent}{"${title}" = "${filename}"}`;

  if (section.lastItemLine >= 0) {
    lines[section.lastItemLine] = ensureTrailingComma(lines[section.lastItemLine]);
    lines.splice(section.lastItemLine + 1, 0, newLine);
  } else {
    lines.splice(section.closeLine, 0, newLine);
  }
  return lines.join("\n");
}

const NAV_HEADER_RE = /^nav\s*=\s*\[\s*$/;

/**
 * Adds a brand new top-level nav group - `{"title" = ["filename",]},` -
 * as the last entry directly inside `nav = [ ... ]`, for when a page
 * doesn't belong under any existing section. Matches the shape every
 * existing top-level entry already uses (a named group wrapping one or
 * more pages) rather than inventing a new, unprecedented shape.
 */
export function insertNewTopLevelSection(text: string, title: string, filename: string): string {
  const lines = text.split(/\r?\n/);
  const navLine = lines.findIndex((line) => NAV_HEADER_RE.test(line));
  if (navLine === -1) {
    throw new Error("Could not find 'nav = [' in zensical.toml");
  }

  let depth = 1;
  let closeLine = -1;
  for (let j = navLine + 1; j < lines.length; j++) {
    depth += countChar(lines[j], "[") - countChar(lines[j], "]");
    if (depth <= 0) {
      closeLine = j;
      break;
    }
  }
  if (closeLine === -1) {
    throw new Error("Could not find the closing ']' of 'nav = [ ... ]' in zensical.toml");
  }

  let lastLine = closeLine - 1;
  while (lastLine > navLine && lines[lastLine].trim() === "") {
    lastLine--;
  }

  const indent = "  ";
  const newBlock = [`${indent}{"${title}" = [`, `${indent}  "${filename}",`, `${indent}]},`];

  if (lastLine > navLine) {
    lines[lastLine] = ensureTrailingComma(lines[lastLine]);
  }
  lines.splice(lastLine + 1, 0, ...newBlock);
  return lines.join("\n");
}
