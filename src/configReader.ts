import { ProdockitConfig } from "./types";

// Just enough TOML to answer "which prodockit.* extensions are registered,
// and what does prodockit.bibliography point at" - not a general TOML
// parser. Mirrors the section shape confirmed directly in zensical.toml:
//
//   [project.markdown_extensions."prodockit.bibliography"]
//   bib_file = "references.bib"
//   csl_style = "harvard-cite-them-right.csl"
const SECTION_RE = /^\[project\.markdown_extensions\."prodockit\.([a-zA-Z_]+)"\]\s*$/;
const BIB_FILE_RE = /^bib_file\s*=\s*"([^"]*)"/;
const CSL_STYLE_RE = /^csl_style\s*=\s*"([^"]*)"/;

export function parseZensicalConfig(text: string): ProdockitConfig {
  const registeredExtensions = new Set<string>();
  let bibFile: string | undefined;
  let cslStyle: string | undefined;
  let inBibliographySection = false;

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    const sectionMatch = SECTION_RE.exec(line);
    if (sectionMatch) {
      registeredExtensions.add(sectionMatch[1]);
      inBibliographySection = sectionMatch[1] === "bibliography";
      continue;
    }
    if (/^\[/.test(line)) {
      // Entered some other, non-prodockit TOML table - stop attributing
      // bib_file/csl_style lines to prodockit.bibliography until we see
      // its own header again.
      inBibliographySection = false;
      continue;
    }
    if (!inBibliographySection) {
      continue;
    }
    const bibMatch = BIB_FILE_RE.exec(line);
    if (bibMatch) {
      bibFile = bibMatch[1];
    }
    const cslMatch = CSL_STYLE_RE.exec(line);
    if (cslMatch) {
      cslStyle = cslMatch[1];
    }
  }

  return { registeredExtensions, bibFile, cslStyle };
}
