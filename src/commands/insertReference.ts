import * as vscode from "vscode";
import { Indexer } from "../indexer";
import { insertTextAtCursor } from "../util/insertText";

interface HeadingQuickPickItem extends vscode.QuickPickItem {
  id: string;
}

const toggleButton: vscode.QuickInputButton = {
  iconPath: new vscode.ThemeIcon("symbol-text"),
  tooltip: "Switch between \\ref{} (number) and \\autoref{} (name)",
};

/**
 * `prodockit.insertReference`: QuickPick over every heading id (indexer.
 * getIndex().headings) - explicit `{: #id }` ids are exact, headings with
 * none show a best-effort slug labeled "(auto id, unverified)" since the
 * real id is whatever prodockit.headings computes at build time. A
 * title-bar toggle button switches between inserting `\ref{id}` (renders
 * as a bare number, e.g. "1.1") and `\autoref{id}` (renders as the
 * heading's own name, plus "on page N" in the PDF) - matching the two
 * separate pd-ref/pd-autoref snippets already shipped.
 */
export function createInsertReferenceCommand(indexer: Indexer) {
  return async (): Promise<void> => {
    const entries = indexer.getIndex().headings;
    if (entries.length === 0) {
      vscode.window.showWarningMessage("Prodockit: no headings found under docs/.");
      return;
    }

    const items: HeadingQuickPickItem[] = entries.map((entry) => ({
      id: entry.id,
      label: entry.text,
      description: entry.file,
      detail: entry.explicit ? `#${entry.id}` : `#${entry.id} (auto id, unverified)`,
    }));

    const picked = await new Promise<{ item: HeadingQuickPickItem; autoref: boolean } | undefined>(
      (resolve) => {
        let autoref = false;
        const qp = vscode.window.createQuickPick<HeadingQuickPickItem>();
        qp.items = items;
        qp.matchOnDescription = true;
        qp.matchOnDetail = true;
        qp.buttons = [toggleButton];
        qp.title = "Insert cross-reference: \\ref{} (number)";
        qp.placeholder = "Search by heading text...";
        qp.onDidTriggerButton(() => {
          autoref = !autoref;
          qp.title = autoref
            ? "Insert cross-reference: \\autoref{} (name)"
            : "Insert cross-reference: \\ref{} (number)";
        });
        qp.onDidAccept(() => {
          const [selection] = qp.selectedItems;
          qp.hide();
          resolve(selection ? { item: selection, autoref } : undefined);
        });
        qp.onDidHide(() => {
          qp.dispose();
          resolve(undefined);
        });
        qp.show();
      }
    );

    if (!picked) {
      return;
    }
    const macro = picked.autoref ? "autoref" : "ref";

    await insertTextAtCursor(`\\${macro}{${picked.item.id}}`);
  };
}
