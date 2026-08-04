import assert from "node:assert/strict";
import { test } from "node:test";
import { parseBibEntries } from "../../src/parsers/bibScanner";

test("parseBibEntries: reads a real references.bib-shaped entry", () => {
  const text = [
    "@book{skou2023,",
    "  author    = {Skoulikari, Anna},",
    "  title     = {Learning Git: A Hands-On and Visual Guide to the Basics of Git},",
    "  year      = {2023},",
    "  publisher = {O'Reilly Media},",
    "  address   = {Sebastopol, CA}",
    "}",
  ].join("\n");
  const [entry] = parseBibEntries(text, "references.bib");
  assert.equal(entry.key, "skou2023");
  assert.equal(entry.entryType, "book");
  assert.equal(entry.author, "Skoulikari, Anna");
  assert.equal(entry.year, "2023");
  assert.match(entry.title ?? "", /Learning Git/);
});

test("parseBibEntries: reads multiple entries in one file, quoted or braced fields", () => {
  const text = [
    "@misc{chacon2014,",
    '  author = "Chacon, Scott",',
    "  title  = {Pro Git},",
    "  year   = {2014}",
    "}",
    "",
    "@book{shotts2019,",
    "  author = {Shotts, William},",
    "  title  = {The Linux Command Line},",
    "  year   = {2019}",
    "}",
  ].join("\n");
  const entries = parseBibEntries(text, "bibliography.bib");
  assert.equal(entries.length, 2);
  assert.equal(entries[0].key, "chacon2014");
  assert.equal(entries[0].author, "Chacon, Scott");
  assert.equal(entries[1].key, "shotts2019");
});

test("parseBibEntries: handles a title field containing braces/colons without breaking entry boundaries", () => {
  const text = [
    "@book{pythonmarkdown2023,",
    "  title = {Python-Markdown: A {Python} implementation of {Markdown}},",
    "  year  = {2023}",
    "}",
  ].join("\n");
  const [entry] = parseBibEntries(text, "references.bib");
  assert.equal(entry.key, "pythonmarkdown2023");
  assert.equal(entry.year, "2023");
});
