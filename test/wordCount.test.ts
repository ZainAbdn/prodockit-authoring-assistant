import assert from "node:assert/strict";
import { test } from "node:test";
import { countWords, isExcludedFromWordCount } from "../src/util/wordCount";

test("countWords: plain prose counts each whitespace-separated word", () => {
  assert.equal(countWords("This is five words here"), 5);
});

test("countWords: strips fenced code blocks entirely, including their own contents", () => {
  const text = "Before\n```python\nprint('this should not be counted at all')\n```\nAfter";
  assert.equal(countWords(text), 2);
});

test("countWords: strips inline code and HTML comments entirely (content included), but only the tags of an HTML element (its own text survives)", () => {
  const text = "Use `git commit` <!-- a comment with words --> <b>bold</b> and **strong** text.";
  // `git commit` (code span) and the whole HTML comment are removed along
  // with their content; <b>/</b> tags themselves are stripped but "bold"
  // survives as prose, same as "**strong**" losing just its '*' characters.
  // Remaining words: Use, bold, and, strong, text.
  assert.equal(countWords(text), 5);
});

test("countWords: an image is fully removed, a link keeps its link text", () => {
  const text = "See ![alt text here](image.png) and [the docs](https://example.com) now.";
  // Image (alt text + all) is dropped entirely; link becomes just its
  // visible text ("the docs").
  assert.equal(countWords(text), "See and the docs now.".split(" ").length);
});

test("countWords: matches prodockit's own count_words() on a representative real-shaped paragraph", () => {
  const text = [
    "# Project Overview",
    "",
    "The objective of this project is to automate the deployment of Grafana onto a Minikube Kubernetes cluster running on an AWS EC2 instance.",
  ].join("\n");
  // Headings strip their leading '#' (stripped as punctuation, not the
  // word after it) - matches Python's [#*_~>|] char-class stripping.
  const words = text.replace(/^#\s*/, "").split(/\s+/).filter(Boolean).length;
  assert.equal(countWords(text), words);
});

test("isExcludedFromWordCount: true only when the front matter block itself sets it", () => {
  const excluded = "---\nicon: lucide/book-open\nexclude_from_word_count: true\nis_appendix: true\n---\n\n# References\n";
  const included = "---\nicon: lucide/file-text\n---\n\n# Section\n\nexclude_from_word_count: true is mentioned but not set here.\n";
  assert.equal(isExcludedFromWordCount(excluded), true);
  assert.equal(isExcludedFromWordCount(included), false);
});

test("isExcludedFromWordCount: false when there's no front matter block at all", () => {
  assert.equal(isExcludedFromWordCount("# Just a heading\n\nSome text.\n"), false);
});
