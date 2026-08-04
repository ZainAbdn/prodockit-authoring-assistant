import * as vscode from "vscode";
import { countWords, isExcludedFromWordCount } from "../util/wordCount";

const DEBOUNCE_MS = 300;

/**
 * A status bar item showing the current file's rough word count (see
 * util/wordCount.ts) whenever a docs/*.md page without
 * `exclude_from_word_count: true` is focused - hidden otherwise (a
 * non-docs file, an excluded appendix page, or no editor focused at all).
 */
export class WordCountStatusBar implements vscode.Disposable {
  private readonly item: vscode.StatusBarItem;
  private readonly disposables: vscode.Disposable[] = [];
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    this.item = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 90);
    this.disposables.push(
      this.item,
      vscode.window.onDidChangeActiveTextEditor((editor) => this.update(editor)),
      vscode.workspace.onDidChangeTextDocument((event) => {
        if (event.document === vscode.window.activeTextEditor?.document) {
          this.updateDebounced(vscode.window.activeTextEditor);
        }
      })
    );
    this.update(vscode.window.activeTextEditor);
  }

  private updateDebounced(editor: vscode.TextEditor | undefined): void {
    if (this.timer) {
      clearTimeout(this.timer);
    }
    this.timer = setTimeout(() => this.update(editor), DEBOUNCE_MS);
  }

  private update(editor: vscode.TextEditor | undefined): void {
    if (!editor || editor.document.languageId !== "markdown") {
      this.item.hide();
      return;
    }
    const relPath = vscode.workspace.asRelativePath(editor.document.uri, false);
    if (!relPath.startsWith("docs/")) {
      this.item.hide();
      return;
    }
    const text = editor.document.getText();
    if (isExcludedFromWordCount(text)) {
      this.item.hide();
      return;
    }
    const count = countWords(text);
    this.item.text = `$(whole-word) ${count} word${count === 1 ? "" : "s"}`;
    this.item.tooltip = "Prodockit: rough word count for this page (matches the build's own count)";
    this.item.show();
  }

  dispose(): void {
    if (this.timer) {
      clearTimeout(this.timer);
    }
    this.disposables.forEach((d) => d.dispose());
  }
}
