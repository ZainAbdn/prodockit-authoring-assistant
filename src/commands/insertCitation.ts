import * as vscode from "vscode";
import { Indexer } from "../indexer";
import { insertTextAtCursor } from "../util/insertText";

interface CitationQuickPickItem extends vscode.QuickPickItem {
  key: string;
}

/**
 * `prodockit.insertCitation`: QuickPick over every BibTeX entry in
 * references.bib/bibliography.bib, inserting `\cite{key}` - the only
 * citation system actually registered in this repo's zensical.toml today
 * (prodockit.bibliography). `\citeref{id}` (prodockit.citations) is NOT
 * registered - see zensical.toml's own comment at the prodockit.headings
 * section and the correction noted in the project plan - so this command
 * deliberately does not offer it, rather than repeating Stage 1's
 * snippet mistake of presenting dead syntax as if it worked. If a
 * workspace's zensical.toml is later changed to register
 * prodockit.citations, indexer.getConfig().registeredExtensions reflects
 * that on the next rebuild - checked here so the warning only shows when
 * genuinely relevant, not hardcoded to today's config.
 */
export function createInsertCitationCommand(indexer: Indexer) {
  return async (): Promise<void> => {
    const config = indexer.getConfig();
    if (!config.registeredExtensions.has("bibliography")) {
      vscode.window.showWarningMessage(
        "Prodockit: prodockit.bibliography isn't registered in zensical.toml, so \\cite{} won't resolve in this workspace."
      );
      return;
    }

    const entries = indexer.getIndex().bibEntries;
    if (entries.length === 0) {
      vscode.window.showWarningMessage(
        `Prodockit: no BibTeX entries found (looked for *.bib files; configured bib_file is "${
          config.bibFile ?? "references.bib"
        }").`
      );
      return;
    }

    const items: CitationQuickPickItem[] = entries
      .slice()
      .sort((a, b) => (a.author ?? a.key).localeCompare(b.author ?? b.key))
      .map((entry) => {
        const authorYear = [entry.author, entry.year ? `(${entry.year})` : undefined]
          .filter(Boolean)
          .join(" ");
        return {
          key: entry.key,
          label: authorYear || entry.key,
          description: entry.title,
          detail: `${entry.key} · ${entry.file}`,
        };
      });

    const picked = await vscode.window.showQuickPick(items, {
      title: "Insert citation (\\cite{})",
      placeHolder: "Search by author, title, or key...",
      matchOnDescription: true,
      matchOnDetail: true,
    });
    if (!picked) {
      return;
    }

    await insertTextAtCursor(`\\cite{${picked.key}}`);
  };
}
