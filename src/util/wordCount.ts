// Ported 1:1 from prodockit/wordcount.py's count_words() - same regex
// pipeline, same order, so this reports the same number the build's own
// word count would (a "rough prose word count", not a precise one, per
// that module's own docstring) rather than an independently invented
// approximation.
export function countWords(text: string): number {
  let stripped = text;
  stripped = stripped.replace(/<!--[\s\S]*?-->/g, " ");
  stripped = stripped.replace(/```[\s\S]*?```/g, " ");
  stripped = stripped.replace(/~~~[\s\S]*?~~~/g, " ");
  stripped = stripped.replace(/`[^`]*`/g, " ");
  stripped = stripped.replace(/<[^>]+>/g, " ");
  stripped = stripped.replace(/!\[[^\]]*\]\([^)]*\)/g, " ");
  stripped = stripped.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1");
  stripped = stripped.replace(/[#*_~>|]/g, " ");
  return stripped.split(/\s+/).filter(Boolean).length;
}

const EXCLUDE_FRONT_MATTER_RE = /^exclude_from_word_count:\s*true\s*$/m;

/**
 * A page opts out of the word count via `exclude_from_word_count: true` in
 * its own YAML front matter (confirmed convention: docs/references.md,
 * acronyms.md, glossary.md, bibliography.md all set this). Only looks
 * inside the leading `---`-delimited block, not the whole document, so a
 * line that happens to say this deeper in the page's prose doesn't count.
 */
export function isExcludedFromWordCount(text: string): boolean {
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  if (!match) {
    return false;
  }
  return EXCLUDE_FRONT_MATTER_RE.test(match[1]);
}
