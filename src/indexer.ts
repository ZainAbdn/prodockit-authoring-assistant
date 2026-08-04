import * as vscode from "vscode";
import { parseZensicalConfig } from "./configReader";
import { parseBibEntries } from "./parsers/bibScanner";
import { parseGlossaryEntries, parseHeadings } from "./parsers/attrListScanner";
import { parseMacroUsages } from "./parsers/macroUsageScanner";
import { BibEntry, GlossaryEntry, HeadingEntry, ProdockitConfig, WorkspaceIndex } from "./types";

const EMPTY_CONFIG: ProdockitConfig = { registeredExtensions: new Set() };
const EMPTY_INDEX: WorkspaceIndex = {
  headings: [],
  glossaryTerms: [],
  bibEntries: [],
  usedCiteKeys: new Set(),
  usedGlossaryIds: new Set(),
};

/**
 * Owns the in-memory WorkspaceIndex (headings/glossary terms/bib entries)
 * plus the parsed zensical.toml config, rebuilding on activation, on save
 * of any docs/*.md, *.bib, or zensical.toml file, and on the manual
 * "Prodockit: Rebuild Reference Index" command - never per-keystroke, per
 * the plan's "regex/line-scan, cheap to rebuild" design.
 */
export class Indexer implements vscode.Disposable {
  private index: WorkspaceIndex = EMPTY_INDEX;
  private config: ProdockitConfig = EMPTY_CONFIG;
  private readonly disposables: vscode.Disposable[] = [];
  private readonly onDidChangeEmitter = new vscode.EventEmitter<void>();
  readonly onDidChange = this.onDidChangeEmitter.event;

  constructor() {
    const watcher = vscode.workspace.createFileSystemWatcher(
      "**/{docs/**/*.md,*.bib,zensical.toml}"
    );
    this.disposables.push(
      watcher,
      watcher.onDidChange(() => this.rebuild()),
      watcher.onDidCreate(() => this.rebuild()),
      watcher.onDidDelete(() => this.rebuild()),
      vscode.workspace.onDidSaveTextDocument((doc) => {
        if (isRelevant(doc.uri)) {
          this.rebuild();
        }
      })
    );
  }

  getIndex(): WorkspaceIndex {
    return this.index;
  }

  getConfig(): ProdockitConfig {
    return this.config;
  }

  async rebuild(): Promise<void> {
    const root = vscode.workspace.workspaceFolders?.[0];
    if (!root) {
      this.index = EMPTY_INDEX;
      this.config = EMPTY_CONFIG;
      this.onDidChangeEmitter.fire();
      return;
    }

    this.config = await readZensicalConfig(root.uri);

    const headings: HeadingEntry[] = [];
    const glossaryTerms: GlossaryEntry[] = [];
    let bibEntries: BibEntry[] = [];
    const usedCiteKeys = new Set<string>();
    const usedGlossaryIds = new Set<string>();

    const docFiles = await vscode.workspace.findFiles("docs/**/*.md");
    for (const uri of docFiles) {
      const text = await readText(uri);
      if (text === undefined) {
        continue;
      }
      const relPath = vscode.workspace.asRelativePath(uri, false);
      headings.push(...parseHeadings(text, relPath));
      glossaryTerms.push(...parseGlossaryEntries(text, relPath));
      for (const usage of parseMacroUsages(text, relPath)) {
        if (usage.macro === "cite") {
          usedCiteKeys.add(usage.id);
        } else if (usage.macro === "gls") {
          usedGlossaryIds.add(usage.id);
        }
      }
    }

    const bibFiles = await vscode.workspace.findFiles("*.bib");
    for (const uri of bibFiles) {
      const text = await readText(uri);
      if (text === undefined) {
        continue;
      }
      const relPath = vscode.workspace.asRelativePath(uri, false);
      bibEntries = bibEntries.concat(parseBibEntries(text, relPath));
    }

    this.index = { headings, glossaryTerms, bibEntries, usedCiteKeys, usedGlossaryIds };
    this.onDidChangeEmitter.fire();
  }

  dispose(): void {
    this.disposables.forEach((d) => d.dispose());
    this.onDidChangeEmitter.dispose();
  }
}

async function readZensicalConfig(root: vscode.Uri): Promise<ProdockitConfig> {
  const uri = vscode.Uri.joinPath(root, "zensical.toml");
  const text = await readText(uri);
  return text === undefined ? EMPTY_CONFIG : parseZensicalConfig(text);
}

async function readText(uri: vscode.Uri): Promise<string | undefined> {
  try {
    const bytes = await vscode.workspace.fs.readFile(uri);
    return Buffer.from(bytes).toString("utf8");
  } catch {
    return undefined;
  }
}

function isRelevant(uri: vscode.Uri): boolean {
  const rel = vscode.workspace.asRelativePath(uri, false);
  return (
    (rel.startsWith("docs/") && rel.endsWith(".md")) ||
    rel.endsWith(".bib") ||
    rel === "zensical.toml"
  );
}
