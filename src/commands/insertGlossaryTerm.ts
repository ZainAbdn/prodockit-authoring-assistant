import * as vscode from "vscode";
import { Indexer } from "../indexer";
import { insertTextAtCursor } from "../util/insertText";

interface GlossaryQuickPickItem extends vscode.QuickPickItem {
  id: string;
}

/**
 * `prodockit.insertGlossaryTerm`: QuickPick over every `.acronym`/
 * `.glossary` `data-term` entry from docs/acronyms.md and docs/glossary.md
 * (indexer.getIndex().glossaryTerms), inserting `\gls{id}` at the cursor -
 * so a student picks "Continuous Integration/Continuous Deployment"
 * instead of having to already know its id is `ci-cd`.
 */
export function createInsertGlossaryTermCommand(indexer: Indexer) {
  return async (): Promise<void> => {
    const entries = indexer.getIndex().glossaryTerms;
    if (entries.length === 0) {
      vscode.window.showWarningMessage(
        "Prodockit: no glossary/acronym entries found in docs/acronyms.md or docs/glossary.md."
      );
      return;
    }

    const items: GlossaryQuickPickItem[] = entries
      .slice()
      .sort((a, b) => a.term.localeCompare(b.term))
      .map((entry) => ({
        id: entry.id,
        label: entry.term,
        description: `${entry.kind} · ${entry.file}`,
        detail: entry.definition,
      }));

    const picked = await vscode.window.showQuickPick(items, {
      title: "Insert glossary/acronym term",
      placeHolder: "Search by term name...",
      matchOnDescription: true,
      matchOnDetail: true,
    });
    if (!picked) {
      return;
    }

    await insertTextAtCursor(`\\gls{${picked.id}}`);
  };
}
