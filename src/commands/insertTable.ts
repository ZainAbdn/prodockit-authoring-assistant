import * as vscode from "vscode";
import { buildTableBlock } from "../util/tableBlock";
import { insertTextAtCursor } from "../util/insertText";

function parsePositiveInt(value: string | undefined): number | undefined {
  if (value === undefined) {
    return undefined;
  }
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

/**
 * `prodockit.insertTable`: prompts for columns/rows/caption and inserts a
 * Markdown table with the required `table-caption | <` block already
 * wired up, instead of a bare table a student would have to remember to
 * wrap themselves.
 */
export function createInsertTableCommand() {
  return async (): Promise<void> => {
    const columnsInput = await vscode.window.showInputBox({
      prompt: "Number of columns",
      value: "3",
      validateInput: (value) => (parsePositiveInt(value) ? undefined : "Enter a positive number"),
    });
    const columns = parsePositiveInt(columnsInput);
    if (columns === undefined) {
      return;
    }

    const rowsInput = await vscode.window.showInputBox({
      prompt: "Number of rows (not counting the header row)",
      value: "2",
      validateInput: (value) => (parsePositiveInt(value) ? undefined : "Enter a positive number"),
    });
    const rows = parsePositiveInt(rowsInput);
    if (rows === undefined) {
      return;
    }

    const caption = await vscode.window.showInputBox({
      prompt: 'Caption (shown above the table, auto-numbered "Table N.N")',
      value: "Table caption",
    });
    if (caption === undefined) {
      return;
    }

    await insertTextAtCursor(buildTableBlock({ columns, rows, caption: caption || "" }));
  };
}
