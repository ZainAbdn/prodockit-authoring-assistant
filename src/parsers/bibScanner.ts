import { BibEntry } from "../types";

// Just enough BibTeX to build a picker label - not a full parser. Matches
// `@type{key,` (same idiom prodockit.bibliography itself uses to find
// entries) then reads lines until brace balance returns to zero, pulling
// author/title/year via a simple `field = {...}` / `field = "..."` scan.
const ENTRY_START_RE = /^@(\w+)\{\s*([^,\s]+)\s*,/;
const FIELD_RE = /(\w+)\s*=\s*(?:\{([^{}]*)\}|"([^"]*)")/g;

export function parseBibEntries(text: string, file: string): BibEntry[] {
  const entries: BibEntry[] = [];
  const lines = text.split(/\r?\n/);

  let i = 0;
  while (i < lines.length) {
    const start = ENTRY_START_RE.exec(lines[i]);
    if (!start) {
      i++;
      continue;
    }
    const [, entryType, key] = start;
    let balance = countBraces(lines[i]);
    const bodyLines = [lines[i]];
    let j = i + 1;
    while (j < lines.length && balance > 0) {
      balance += countBraces(lines[j]);
      bodyLines.push(lines[j]);
      j++;
    }
    const body = bodyLines.join("\n");

    const fields: Record<string, string> = {};
    let fieldMatch: RegExpExecArray | null;
    FIELD_RE.lastIndex = 0;
    while ((fieldMatch = FIELD_RE.exec(body))) {
      const [, name, braced, quoted] = fieldMatch;
      fields[name.toLowerCase()] = (braced ?? quoted ?? "").trim();
    }

    entries.push({
      key,
      entryType,
      author: fields.author,
      title: fields.title,
      year: fields.year,
      file,
    });

    i = j;
  }

  return entries;
}

function countBraces(line: string): number {
  let balance = 0;
  for (const char of line) {
    if (char === "{") balance++;
    else if (char === "}") balance--;
  }
  return balance;
}
