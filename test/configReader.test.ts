import assert from "node:assert/strict";
import { test } from "node:test";
import { parseZensicalConfig } from "../src/configReader";

test("parseZensicalConfig: reads the registered prodockit.* extensions and bibliography settings from real zensical.toml shape", () => {
  const text = [
    '[project.markdown_extensions."prodockit.headings"]',
    'auto_number = true',
    "",
    '[project.markdown_extensions."prodockit.refs"]',
    '[project.markdown_extensions."prodockit.glossary"]',
    '[project.markdown_extensions."prodockit.bibliography"]',
    'bib_file = "references.bib"',
    'csl_style = "harvard-cite-them-right.csl"',
    '[project.markdown_extensions."prodockit.tables"]',
    '[project.markdown_extensions."prodockit.index"]',
  ].join("\n");

  const config = parseZensicalConfig(text);
  assert.equal(config.registeredExtensions.has("bibliography"), true);
  assert.equal(config.registeredExtensions.has("citations"), false);
  assert.equal(config.bibFile, "references.bib");
  assert.equal(config.cslStyle, "harvard-cite-them-right.csl");
});

test("parseZensicalConfig: bib_file/csl_style lines outside the bibliography section are ignored", () => {
  const text = [
    '[project.markdown_extensions."prodockit.bibliography"]',
    'bib_file = "references.bib"',
    "",
    "[some.other.table]",
    'bib_file = "should-not-count.bib"',
  ].join("\n");

  const config = parseZensicalConfig(text);
  assert.equal(config.bibFile, "references.bib");
});

test("parseZensicalConfig: an empty/unrelated file yields no registered extensions", () => {
  const config = parseZensicalConfig("site_name = \"Example\"\n");
  assert.equal(config.registeredExtensions.size, 0);
  assert.equal(config.bibFile, undefined);
});
