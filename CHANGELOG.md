# Changelog

All notable changes to this project are documented here. Format loosely follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## 1.0.0

First public release.

### Added
- Sidebar (Activity Bar icon → **Authoring Assistant** view) listing cross-references, citations, and glossary/acronym terms — click to insert, with "(unused)" markers on citation/glossary entries never actually cited anywhere.
- `Prodockit: Insert Cross-Reference...`, `Insert Citation...`, `Insert Glossary/Acronym Term...` — searchable pickers instead of typing raw `\ref{}`/`\cite{}`/`\gls{}` ids.
- `Prodockit: Insert Image...` and paste-an-image-to-insert-a-figure support.
- `Prodockit: Insert Table...` — column/row/caption wizard with the required caption block wired in.
- `Prodockit: Insert New Page...` — creates a `docs/*.md` page and registers it in `zensical.toml`'s `nav` in one step.
- Live diagnostics for unresolved `\ref{}`/`\cite{}`/`\gls{}` ids and inactive `\citeref{}` usage.
- Hover previews resolving what a macro call points to.
- `Prodockit: Start/Stop Preview` — `zensical serve` with a parsed status bar indicator instead of a raw terminal.
- Word count status bar item (ported from prodockit's own word-count algorithm).
- `Prodockit: Rebuild Reference Index`.
