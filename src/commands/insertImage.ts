import * as path from "path";
import * as vscode from "vscode";
import { buildFigureBlock } from "../util/figureBlock";
import { getInsertionEditor, insertTextAtCursor } from "../util/insertText";
import { getAssetsDirUri, relativeMarkdownPath, uniqueDestination } from "../util/workspacePaths";

const IMAGE_FILTERS: Record<string, string[]> = {
  Images: ["png", "jpg", "jpeg", "gif", "svg", "webp"],
};

/**
 * `prodockit.insertImage`: browse for an image file, copy it into
 * docs/assets/ (flat, matching the existing convention - not
 * docs/images/), then insert the same `pd-figure`/`pd-screenshot` shaped
 * block the snippets produce, with the path made relative to the
 * *referencing* file (matching how every docs/*.md page already links
 * into assets/).
 */
export function createInsertImageCommand() {
  return async (): Promise<void> => {
    const editor = getInsertionEditor();
    if (!editor) {
      vscode.window.showWarningMessage("Prodockit: open a Markdown file first.");
      return;
    }

    const assetsDirUri = getAssetsDirUri();
    if (!assetsDirUri) {
      vscode.window.showWarningMessage("Prodockit: open this repo as a workspace folder first.");
      return;
    }

    const picked = await vscode.window.showOpenDialog({
      canSelectMany: false,
      filters: IMAGE_FILTERS,
      title: "Select an image to insert",
    });
    if (!picked || picked.length === 0) {
      return;
    }
    const sourceUri = picked[0];

    await vscode.workspace.fs.createDirectory(assetsDirUri);
    const destUri = await uniqueDestination(assetsDirUri, path.basename(sourceUri.fsPath));
    await vscode.workspace.fs.copy(sourceUri, destUri, { overwrite: false });

    const altText = await vscode.window.showInputBox({
      prompt: "Alt text (for accessibility, doesn't need to match the caption)",
      value: path.basename(sourceUri.fsPath, path.extname(sourceUri.fsPath)),
    });
    if (altText === undefined) {
      return;
    }

    const caption = await vscode.window.showInputBox({
      prompt: "Caption (shown under the figure, auto-numbered \"Figure N.N\")",
      value: altText,
    });
    if (caption === undefined) {
      return;
    }

    const width = await vscode.window.showInputBox({
      prompt: "Width, e.g. 600 (leave blank for no width attribute)",
    });

    const isScreenshot = await vscode.window.showQuickPick(["No", "Yes"], {
      title: "Is this a screenshot of an application or website?",
      placeHolder: "Adds the .screenshot class (border/shadow) - required for actual screenshots",
    });

    const relativePath = relativeMarkdownPath(editor.document.uri, destUri);
    const block = buildFigureBlock({
      altText: altText || "",
      relativePath,
      width: width || undefined,
      screenshot: isScreenshot === "Yes",
      caption: caption || "",
    });

    await insertTextAtCursor(block);
  };
}
