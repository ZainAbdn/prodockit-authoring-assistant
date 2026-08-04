import * as vscode from "vscode";
import { Indexer } from "../indexer";

/**
 * `prodockit.rebuildIndex`: manual re-scan, for right after a student
 * hand-edits a .bib file or attr_list entry outside the normal
 * save-triggered rebuild (e.g. editing in another program).
 */
export function createRebuildIndexCommand(indexer: Indexer) {
  return async (): Promise<void> => {
    await indexer.rebuild();
    const { headings, glossaryTerms, bibEntries } = indexer.getIndex();
    vscode.window.showInformationMessage(
      `Prodockit: index rebuilt - ${headings.length} headings, ${glossaryTerms.length} glossary/acronym terms, ${bibEntries.length} bibliography entries.`
    );
  };
}
