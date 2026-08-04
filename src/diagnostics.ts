import * as vscode from "vscode";
import { Indexer } from "./indexer";
import { MacroUsage, parseMacroUsages } from "./parsers/macroUsageScanner";

const DEBOUNCE_MS = 300;

/**
 * Live diagnostics for `\ref{}`/`\autoref{}`/`\cite{}`/`\gls{}` usages that
 * won't resolve, plus a dedicated warning for `\citeref{}` (inactive in
 * this repo - see the Stage 1 correction: prodockit.citations isn't
 * registered in zensical.toml, only prodockit.bibliography is). Scans the
 * LIVE buffer text of the document being edited (not disk) so a typo shows
 * up as you type it, resolved against the Indexer's current definitions
 * (which still come from disk/save - fine, since instant feedback matters
 * for the usage you're actively typing, not for a definition edited
 * elsewhere a moment ago).
 */
export class DiagnosticsEngine implements vscode.Disposable {
  private readonly collection: vscode.DiagnosticCollection;
  private readonly disposables: vscode.Disposable[] = [];
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();

  constructor(private readonly indexer: Indexer) {
    this.collection = vscode.languages.createDiagnosticCollection("prodockit");
    this.disposables.push(
      this.collection,
      vscode.workspace.onDidOpenTextDocument((doc) => this.lintNow(doc)),
      vscode.workspace.onDidChangeTextDocument((event) => this.lintDebounced(event.document)),
      vscode.workspace.onDidCloseTextDocument((doc) => this.clear(doc)),
      indexer.onDidChange(() => this.relintOpenDocuments())
    );
    vscode.workspace.textDocuments.forEach((doc) => this.lintNow(doc));
  }

  private lintDebounced(document: vscode.TextDocument): void {
    if (document.languageId !== "markdown") {
      return;
    }
    const key = document.uri.toString();
    const existing = this.timers.get(key);
    if (existing) {
      clearTimeout(existing);
    }
    this.timers.set(
      key,
      setTimeout(() => {
        this.timers.delete(key);
        this.lintNow(document);
      }, DEBOUNCE_MS)
    );
  }

  private relintOpenDocuments(): void {
    vscode.workspace.textDocuments.forEach((doc) => this.lintNow(doc));
  }

  private lintNow(document: vscode.TextDocument): void {
    if (document.languageId !== "markdown") {
      return;
    }
    const file = vscode.workspace.asRelativePath(document.uri, false);
    const usages = parseMacroUsages(document.getText(), file);
    const config = this.indexer.getConfig();
    const index = this.indexer.getIndex();
    const diagnostics: vscode.Diagnostic[] = [];

    for (const usage of usages) {
      const message = this.resolveMessage(usage, config, index);
      if (!message) {
        continue;
      }
      const range = new vscode.Range(
        new vscode.Position(usage.line - 1, usage.startChar),
        new vscode.Position(usage.line - 1, usage.endChar)
      );
      const diagnostic = new vscode.Diagnostic(range, message, vscode.DiagnosticSeverity.Warning);
      diagnostic.source = "prodockit";
      diagnostics.push(diagnostic);
    }

    this.collection.set(document.uri, diagnostics);
  }

  private resolveMessage(
    usage: MacroUsage,
    config: ReturnType<Indexer["getConfig"]>,
    index: ReturnType<Indexer["getIndex"]>
  ): string | undefined {
    switch (usage.macro) {
      case "citeref":
        return "\\citeref{} is inactive in this repo (prodockit.citations isn't registered in zensical.toml, only prodockit.bibliography is) - it won't resolve. Use \\cite{} with a references.bib/bibliography.bib key instead.";
      case "ref":
      case "autoref":
        return index.headings.some((h) => h.id === usage.id)
          ? undefined
          : `No heading found with id '${usage.id}' - it won't resolve (renders as "??"). Add {: #${usage.id} } to the target heading, or pick from Prodockit: Insert Cross-Reference....`;
      case "cite":
        if (!config.registeredExtensions.has("bibliography")) {
          return "prodockit.bibliography isn't registered in zensical.toml, so \\cite{} won't resolve in this workspace.";
        }
        return index.bibEntries.some((b) => b.key === usage.id)
          ? undefined
          : `No bibliography entry with key '${usage.id}' found in ${config.bibFile ?? "references.bib"} (or bibliography.bib) - it won't resolve (renders as "[?]").`;
      case "gls":
        return index.glossaryTerms.some((g) => g.id === usage.id)
          ? undefined
          : `No glossary/acronym entry found with id '${usage.id}' - it won't resolve (renders as "?"). Add it to acronyms.md/glossary.md, or pick from Prodockit: Insert Glossary/Acronym Term....`;
      default:
        return undefined;
    }
  }

  private clear(document: vscode.TextDocument): void {
    this.collection.delete(document.uri);
    const key = document.uri.toString();
    const timer = this.timers.get(key);
    if (timer) {
      clearTimeout(timer);
      this.timers.delete(key);
    }
  }

  dispose(): void {
    this.timers.forEach((timer) => clearTimeout(timer));
    this.timers.clear();
    this.disposables.forEach((d) => d.dispose());
  }
}
