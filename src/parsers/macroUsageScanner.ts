export type MacroName = "ref" | "autoref" | "cite" | "citeref" | "gls";

export interface MacroUsage {
  macro: MacroName;
  id: string;
  file: string;
  line: number;
  /** Character offset of the id text (not the whole `\macro{...}` call) within its line. */
  startChar: number;
  endChar: number;
}

// Mirrored exactly from prodockit's own source, same as attrListScanner.ts
// mirrors the definition-side patterns:
//   \ref{id} / \autoref{id}   - prodockit/refs.py REF_RE / AUTOREF_RE
//   \cite{key}                - prodockit/bibliography.py CITE_RE (single key, no comma/whitespace)
//   \citeref{id}               - prodockit/citations.py CITE_RE shape - inactive in this repo
//                                 (prodockit.citations isn't registered, see configReader.ts) but
//                                 still matched here so diagnostics.ts can warn on it specifically
//                                 rather than silently ignoring it.
//   \gls{id}                   - prodockit/glossary.py GLS_RE
const PATTERNS: Array<{ macro: MacroName; re: RegExp }> = [
  { macro: "autoref", re: /\\autoref\{([^}\s]+)\}/g },
  { macro: "ref", re: /\\ref\{([^}\s]+)\}/g },
  { macro: "cite", re: /\\cite\{([^}\s,]+)\}/g },
  { macro: "citeref", re: /\\citeref\{([^}]+)\}/g },
  { macro: "gls", re: /\\gls\{([^}\s]+)\}/g },
];

/**
 * Finds every `\ref{}`/`\autoref{}`/`\cite{}`/`\citeref{}`/`\gls{}` USAGE in
 * `text` (as opposed to attrListScanner.ts's definitions) - shared by the
 * live diagnostics engine, the hover provider, and the indexer's
 * dead-entry detection, so all three agree on exactly what counts as a
 * macro call and where its id sits, character-for-character.
 *
 * `\autoref` is matched before `\ref` (both regexes run independently over
 * the whole text) - REF_RE's own `\ref\{` would otherwise never match
 * inside `\autoref{id}` in the first place since `\autoref` doesn't
 * contain the substring `\ref{` immediately before an id, so order here
 * doesn't actually cause double-matches; listed autoref-first purely for
 * readability, matching refs.py's own registration-priority comment.
 */
export function parseMacroUsages(text: string, file: string): MacroUsage[] {
  const usages: MacroUsage[] = [];
  const lines = text.split(/\r?\n/);

  lines.forEach((line, index) => {
    for (const { macro, re } of PATTERNS) {
      re.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = re.exec(line))) {
        const id = match[1];
        // The id always starts immediately after the call's opening brace -
        // computed from the brace position rather than `indexOf(id)` so a
        // pathological id (one that happens to recur inside its own macro
        // name, e.g. via an unusual match) can never throw the offset off.
        const idStart = match.index + match[0].indexOf("{") + 1;
        usages.push({
          macro,
          id,
          file,
          line: index + 1,
          startChar: idStart,
          endChar: idStart + id.length,
        });
      }
    }
  });

  return usages;
}
