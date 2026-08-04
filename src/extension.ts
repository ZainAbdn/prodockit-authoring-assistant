import * as vscode from "vscode";
import {
  createInsertCitationByKeyCommand,
  createInsertGlossaryTermByIdCommand,
  createInsertReferenceByIdCommand,
} from "./commands/directInsert";
import { createInsertCitationCommand } from "./commands/insertCitation";
import { createInsertGlossaryTermCommand } from "./commands/insertGlossaryTerm";
import { createInsertImageCommand } from "./commands/insertImage";
import { createInsertNewPageCommand } from "./commands/insertNewPage";
import { createInsertReferenceCommand } from "./commands/insertReference";
import { createInsertTableCommand } from "./commands/insertTable";
import { createRebuildIndexCommand } from "./commands/rebuildIndex";
import { createStartServeCommand, createStopServeCommand } from "./commands/runServe";
import { DiagnosticsEngine } from "./diagnostics";
import { MacroHoverProvider } from "./hover/macroHoverProvider";
import { Indexer } from "./indexer";
import { ImagePasteProvider, PRODOCKIT_FIGURE_PASTE_KIND } from "./paste/imagePasteProvider";
import { ServeController } from "./serve/serveController";
import { ProdockitTreeDataProvider } from "./sidebar/treeDataProvider";
import { trackLastActiveMarkdownEditor } from "./util/insertText";
import { WordCountStatusBar } from "./wordCount/statusBar";

export function activate(context: vscode.ExtensionContext): void {
  const indexer = new Indexer();
  const serveController = new ServeController();
  const treeDataProvider = new ProdockitTreeDataProvider(indexer, serveController);
  const diagnosticsEngine = new DiagnosticsEngine(indexer);
  const wordCountStatusBar = new WordCountStatusBar();
  context.subscriptions.push(
    indexer,
    serveController,
    treeDataProvider,
    diagnosticsEngine,
    wordCountStatusBar
  );

  trackLastActiveMarkdownEditor(context);
  void indexer.rebuild();

  context.subscriptions.push(
    vscode.commands.registerCommand(
      "prodockit.insertReference",
      createInsertReferenceCommand(indexer)
    ),
    vscode.commands.registerCommand(
      "prodockit.insertCitation",
      createInsertCitationCommand(indexer)
    ),
    vscode.commands.registerCommand(
      "prodockit.insertGlossaryTerm",
      createInsertGlossaryTermCommand(indexer)
    ),
    vscode.commands.registerCommand("prodockit.insertImage", createInsertImageCommand()),
    vscode.commands.registerCommand("prodockit.insertTable", createInsertTableCommand()),
    vscode.commands.registerCommand("prodockit.insertNewPage", createInsertNewPageCommand()),
    vscode.commands.registerCommand("prodockit.rebuildIndex", createRebuildIndexCommand(indexer)),
    vscode.commands.registerCommand(
      "prodockit.startServe",
      createStartServeCommand(serveController)
    ),
    vscode.commands.registerCommand(
      "prodockit.stopServe",
      createStopServeCommand(serveController)
    ),
    // Sidebar-only: invoked with an id/key argument from a clicked tree
    // item, not exposed in the Command Palette (see directInsert.ts).
    vscode.commands.registerCommand(
      "prodockit.insertReferenceById",
      createInsertReferenceByIdCommand()
    ),
    vscode.commands.registerCommand(
      "prodockit.insertCitationByKey",
      createInsertCitationByKeyCommand()
    ),
    vscode.commands.registerCommand(
      "prodockit.insertGlossaryTermById",
      createInsertGlossaryTermByIdCommand()
    )
  );

  context.subscriptions.push(
    vscode.window.registerTreeDataProvider("prodockit.sidebarView", treeDataProvider)
  );

  context.subscriptions.push(
    vscode.languages.registerHoverProvider({ language: "markdown" }, new MacroHoverProvider(indexer))
  );

  context.subscriptions.push(
    vscode.languages.registerDocumentPasteEditProvider(
      { language: "markdown" },
      new ImagePasteProvider(),
      {
        providedPasteEditKinds: [PRODOCKIT_FIGURE_PASTE_KIND],
        pasteMimeTypes: ["image/png", "image/jpeg", "image/gif", "image/webp", "image/svg+xml"],
      }
    )
  );
}

export function deactivate(): void {
  // Disposal is handled entirely via context.subscriptions above.
}
