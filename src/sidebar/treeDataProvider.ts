import * as vscode from "vscode";
import { Indexer } from "../indexer";
import { ServeController } from "../serve/serveController";

type CategoryId = "actions" | "headings" | "citations" | "glossary";

interface CategoryNode {
  kind: "category";
  id: CategoryId;
  label: string;
  icon: string;
}

interface ActionNode {
  kind: "action";
  label: string;
  icon: string;
  command: string;
  args?: unknown[];
}

interface EntryNode {
  kind: "entry";
  label: string;
  description?: string;
  tooltip?: string;
  icon: string;
  command: string;
  args: unknown[];
}

interface InfoNode {
  kind: "info";
  label: string;
}

type Node = CategoryNode | ActionNode | EntryNode | InfoNode;

const CATEGORIES: CategoryNode[] = [
  { kind: "category", id: "actions", label: "Actions", icon: "zap" },
  { kind: "category", id: "headings", label: "Cross-References (\\ref)", icon: "symbol-numeric" },
  { kind: "category", id: "citations", label: "Citations (\\cite)", icon: "book" },
  { kind: "category", id: "glossary", label: "Glossary & Acronyms (\\gls)", icon: "symbol-key" },
];

/**
 * Sidebar tree for the Prodockit Authoring Assistant view - lets a
 * student browse and click a reference/citation/glossary term directly,
 * instead of opening a QuickPick from the Command Palette or right-click
 * menu each time. Built on the same `Indexer`/`ServeController` the
 * QuickPick commands already use, so it's always the same data - this is
 * just a second way to reach it, not a second source of truth.
 */
export class ProdockitTreeDataProvider implements vscode.TreeDataProvider<Node> {
  private readonly onDidChangeTreeDataEmitter = new vscode.EventEmitter<Node | undefined | void>();
  readonly onDidChangeTreeData = this.onDidChangeTreeDataEmitter.event;
  private readonly disposables: vscode.Disposable[] = [];

  constructor(
    private readonly indexer: Indexer,
    private readonly serveController: ServeController
  ) {
    this.disposables.push(
      indexer.onDidChange(() => this.onDidChangeTreeDataEmitter.fire()),
      serveController.onDidChangeState(() => this.onDidChangeTreeDataEmitter.fire())
    );
  }

  getTreeItem(node: Node): vscode.TreeItem {
    if (node.kind === "category") {
      const item = new vscode.TreeItem(node.label, vscode.TreeItemCollapsibleState.Expanded);
      item.iconPath = new vscode.ThemeIcon(node.icon);
      item.contextValue = "prodockit.category";
      return item;
    }
    if (node.kind === "info") {
      const item = new vscode.TreeItem(node.label, vscode.TreeItemCollapsibleState.None);
      item.iconPath = new vscode.ThemeIcon("info");
      return item;
    }
    const item = new vscode.TreeItem(node.label, vscode.TreeItemCollapsibleState.None);
    item.iconPath = new vscode.ThemeIcon(node.icon);
    if (node.kind === "entry") {
      item.description = node.description;
      item.tooltip = node.tooltip;
    }
    item.command = { command: node.command, title: node.label, arguments: node.args };
    return item;
  }

  getChildren(node?: Node): Node[] {
    if (!node) {
      return CATEGORIES;
    }
    if (node.kind !== "category") {
      return [];
    }
    switch (node.id) {
      case "actions":
        return this.actionNodes();
      case "headings":
        return this.headingNodes();
      case "citations":
        return this.citationNodes();
      case "glossary":
        return this.glossaryNodes();
      default:
        return [];
    }
  }

  private actionNodes(): Node[] {
    const running = this.serveController.isRunning();
    return [
      {
        kind: "action",
        label: "Insert Image...",
        icon: "file-media",
        command: "prodockit.insertImage",
      },
      {
        kind: "action",
        label: "Insert Table...",
        icon: "table",
        command: "prodockit.insertTable",
      },
      {
        kind: "action",
        label: "Insert New Page...",
        icon: "new-file",
        command: "prodockit.insertNewPage",
      },
      running
        ? { kind: "action", label: "Stop Preview", icon: "debug-stop", command: "prodockit.stopServe" }
        : { kind: "action", label: "Start Preview", icon: "play", command: "prodockit.startServe" },
      {
        kind: "action",
        label: "Rebuild Index",
        icon: "refresh",
        command: "prodockit.rebuildIndex",
      },
    ];
  }

  private headingNodes(): Node[] {
    const headings = this.indexer.getIndex().headings;
    if (headings.length === 0) {
      return [{ kind: "info", label: "No headings found under docs/" }];
    }
    return headings.map((entry) => ({
      kind: "entry",
      label: entry.text,
      description: entry.file,
      tooltip: entry.explicit
        ? `\\ref{${entry.id}}`
        : `\\ref{${entry.id}} (auto id, unverified - add {: #id } to the heading to pin it)`,
      icon: "symbol-numeric",
      command: "prodockit.insertReferenceById",
      args: [entry.id],
    }));
  }

  private citationNodes(): Node[] {
    const config = this.indexer.getConfig();
    if (!config.registeredExtensions.has("bibliography")) {
      return [
        { kind: "info", label: "prodockit.bibliography isn't enabled in zensical.toml" },
      ];
    }
    const entries = this.indexer.getIndex().bibEntries;
    if (entries.length === 0) {
      return [
        {
          kind: "info",
          label: `No entries found in ${config.bibFile ?? "references.bib"}`,
        },
      ];
    }
    const usedCiteKeys = this.indexer.getIndex().usedCiteKeys;
    return entries.map((entry) => {
      const authorYear = [entry.author, entry.year ? `(${entry.year})` : undefined]
        .filter(Boolean)
        .join(" ");
      const used = usedCiteKeys.has(entry.key);
      return {
        kind: "entry",
        label: authorYear || entry.key,
        description: used ? entry.title : `${entry.title ?? ""} (unused)`.trim(),
        tooltip: used
          ? `\\cite{${entry.key}} · ${entry.file}`
          : `\\cite{${entry.key}} · ${entry.file} - not cited anywhere in docs/*.md yet`,
        icon: "book",
        command: "prodockit.insertCitationByKey",
        args: [entry.key],
      };
    });
  }

  private glossaryNodes(): Node[] {
    const entries = this.indexer.getIndex().glossaryTerms;
    if (entries.length === 0) {
      return [
        { kind: "info", label: "No entries found in docs/acronyms.md or docs/glossary.md" },
      ];
    }
    const usedGlossaryIds = this.indexer.getIndex().usedGlossaryIds;
    return entries
      .slice()
      .sort((a, b) => a.term.localeCompare(b.term))
      .map((entry) => {
        const used = usedGlossaryIds.has(entry.id);
        return {
          kind: "entry",
          label: entry.term,
          description: used ? entry.kind : `${entry.kind} (unused)`,
          tooltip: used
            ? entry.definition
            : `${entry.definition} - not referenced with \\gls{} anywhere in docs/*.md yet`,
          icon: "symbol-key",
          command: "prodockit.insertGlossaryTermById",
          args: [entry.id],
        };
      });
  }

  dispose(): void {
    this.disposables.forEach((d) => d.dispose());
    this.onDidChangeTreeDataEmitter.dispose();
  }
}
