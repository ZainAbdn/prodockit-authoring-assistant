import * as vscode from "vscode";
import { Indexer } from "../indexer";
import { parseMacroUsages } from "../parsers/macroUsageScanner";

/**
 * Hovering `\ref{id}`/`\autoref{id}`/`\cite{key}`/`\gls{id}` shows what it
 * resolves to, without jumping to the source page. Reuses
 * `macroUsageScanner` on just the hovered line (cheap - no need to scan
 * the whole document) to find which macro call, if any, contains the
 * cursor, then resolves it against the same `Indexer` the diagnostics
 * engine and insert commands already use.
 */
export class MacroHoverProvider implements vscode.HoverProvider {
  constructor(private readonly indexer: Indexer) {}

  provideHover(
    document: vscode.TextDocument,
    position: vscode.Position
  ): vscode.Hover | undefined {
    const line = document.lineAt(position.line).text;
    const usages = parseMacroUsages(line, "");
    const usage = usages.find(
      (u) => position.character >= u.startChar && position.character <= u.endChar
    );
    if (!usage) {
      return undefined;
    }

    const index = this.indexer.getIndex();
    const config = this.indexer.getConfig();
    const markdown = new vscode.MarkdownString();

    switch (usage.macro) {
      case "ref":
      case "autoref": {
        const heading = index.headings.find((h) => h.id === usage.id);
        markdown.appendMarkdown(
          heading
            ? `**${heading.text}**\n\n${heading.file}${heading.explicit ? "" : " · auto id, unverified"}`
            : `⚠️ No heading found with id \`${usage.id}\``
        );
        break;
      }
      case "cite": {
        const entry = index.bibEntries.find((b) => b.key === usage.id);
        if (!entry) {
          markdown.appendMarkdown(
            config.registeredExtensions.has("bibliography")
              ? `⚠️ No bibliography entry with key \`${usage.id}\``
              : "⚠️ prodockit.bibliography isn't registered in zensical.toml"
          );
        } else {
          const authorYear = [entry.author, entry.year ? `(${entry.year})` : undefined]
            .filter(Boolean)
            .join(" ");
          markdown.appendMarkdown(
            `**${authorYear || entry.key}**${entry.title ? `\n\n_${entry.title}_` : ""}\n\n${entry.file}`
          );
        }
        break;
      }
      case "citeref":
        markdown.appendMarkdown(
          "⚠️ \\citeref{} is inactive in this repo - prodockit.citations isn't registered in zensical.toml. Use \\cite{} instead."
        );
        break;
      case "gls": {
        const term = index.glossaryTerms.find((g) => g.id === usage.id);
        markdown.appendMarkdown(
          term
            ? `**${term.term}** (${term.kind})\n\n${term.definition}`
            : `⚠️ No glossary/acronym entry found with id \`${usage.id}\``
        );
        break;
      }
    }

    const range = new vscode.Range(
      new vscode.Position(position.line, usage.startChar),
      new vscode.Position(position.line, usage.endChar)
    );
    return new vscode.Hover(markdown, range);
  }
}
