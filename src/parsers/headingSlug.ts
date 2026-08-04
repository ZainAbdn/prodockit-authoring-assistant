/**
 * Best-effort approximation of python-markdown's `toc` extension slugify
 * (lowercase, strip punctuation, spaces -> hyphens, dedupe with `_N`
 * suffixes) - used ONLY as a fallback label for a heading with no explicit
 * `{: #id }`. Never asserted as ground truth: callers must mark entries
 * built from this as "(auto id, unverified)" since the real id is whatever
 * prodockit.headings/python-markdown compute at build time.
 */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function dedupeSlug(slug: string, seen: Map<string, number>): string {
  const count = seen.get(slug) ?? 0;
  seen.set(slug, count + 1);
  return count === 0 ? slug : `${slug}_${count}`;
}
