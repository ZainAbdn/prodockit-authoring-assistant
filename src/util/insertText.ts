import * as vscode from "vscode";

let lastMarkdownEditor: vscode.TextEditor | undefined;

/**
 * Sidebar tree item clicks move keyboard focus to the tree view, so by the
 * time the click's command handler runs, `vscode.window.activeTextEditor`
 * is already `undefined` - there's no "active editor" once a non-editor
 * view has focus. Tracking the last editor that WAS a focused Markdown
 * file lets a tree click still insert into the report page the student
 * was just working on, instead of silently failing whenever the insert is
 * triggered from the sidebar rather than a right-click/keybinding.
 */
export function trackLastActiveMarkdownEditor(context: vscode.ExtensionContext): void {
  const remember = (editor: vscode.TextEditor | undefined): void => {
    if (editor && editor.document.languageId === "markdown") {
      lastMarkdownEditor = editor;
    }
  };
  remember(vscode.window.activeTextEditor);
  context.subscriptions.push(vscode.window.onDidChangeActiveTextEditor(remember));
}

export function getInsertionEditor(): vscode.TextEditor | undefined {
  const active = vscode.window.activeTextEditor;
  if (active && active.document.languageId === "markdown") {
    return active;
  }
  if (lastMarkdownEditor && !lastMarkdownEditor.document.isClosed) {
    return lastMarkdownEditor;
  }
  return undefined;
}

/**
 * Replaces the insertion editor's current selection with `text`. Shared by
 * every insert command (QuickPick-driven and sidebar tree-click-driven
 * alike) so all of them fall back to the last focused Markdown editor the
 * same way, rather than each command re-implementing its own "which
 * editor?" logic.
 */
export async function insertTextAtCursor(text: string): Promise<boolean> {
  const editor = getInsertionEditor();
  if (!editor) {
    vscode.window.showWarningMessage("Prodockit: open a Markdown file first.");
    return false;
  }
  await editor.edit((editBuilder) => {
    editBuilder.replace(editor.selection, text);
  });
  // Bring the report page back into focus after a sidebar click so the
  // student can keep typing immediately, instead of the tree view eating
  // focus after every insert.
  await vscode.window.showTextDocument(editor.document, { viewColumn: editor.viewColumn });
  return true;
}
