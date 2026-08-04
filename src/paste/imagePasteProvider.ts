import * as path from "path";
import * as vscode from "vscode";
import { buildFigureBlock } from "../util/figureBlock";
import { getAssetsDirUri, relativeMarkdownPath, uniqueDestination } from "../util/workspacePaths";

const IMAGE_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
  "image/svg+xml",
];

export const PRODOCKIT_FIGURE_PASTE_KIND = vscode.DocumentDropOrPasteEditKind.Empty.append(
  "prodockit",
  "figure"
);

/**
 * Pasting a clipboard image (e.g. a screenshot) into a Markdown file
 * offers this as the PREFERRED paste option (see extension.ts's
 * `providedPasteEditKinds`/priority registration) alongside - not instead
 * of - VS Code's own built-in "insert as plain link" option, which stays
 * available underneath it in the paste-control widget. This one saves the
 * file into docs/assets/ (matching the confirmed convention) and inserts
 * the same figure-caption block pd-figure/pd-screenshot and
 * insertImage.ts produce, not a bare `![](...)` link.
 *
 * A pasted bare URL is deliberately NOT handled here - VS Code core's own
 * `markdown.editor.pasteUrlAsFormattedLink.enabled` setting (turned on in
 * the repo's .vscode/settings.json) already covers that case with no
 * extension code needed.
 */
export class ImagePasteProvider implements vscode.DocumentPasteEditProvider {
  async provideDocumentPasteEdits(
    document: vscode.TextDocument,
    _ranges: readonly vscode.Range[],
    dataTransfer: vscode.DataTransfer,
    _context: vscode.DocumentPasteEditContext,
    token: vscode.CancellationToken
  ): Promise<vscode.DocumentPasteEdit[] | undefined> {
    const imageItem = findImageItem(dataTransfer);
    if (!imageItem) {
      return undefined;
    }
    const file = imageItem.asFile();
    if (!file) {
      return undefined;
    }

    const assetsDirUri = getAssetsDirUri();
    if (!assetsDirUri) {
      return undefined;
    }

    const bytes = await file.data();
    if (token.isCancellationRequested) {
      return undefined;
    }

    const fileName = sanitizeFileName(file.name || "pasted-image.png");
    await vscode.workspace.fs.createDirectory(assetsDirUri);
    const destUri = await uniqueDestination(assetsDirUri, fileName);
    await vscode.workspace.fs.writeFile(destUri, bytes);

    const relativePath = relativeMarkdownPath(document.uri, destUri);
    const altText = path.basename(fileName, path.extname(fileName));
    const block = buildFigureBlock({
      altText,
      relativePath,
      caption: altText,
    });

    const edit = new vscode.DocumentPasteEdit(
      block,
      "Insert as Prodockit figure",
      PRODOCKIT_FIGURE_PASTE_KIND
    );
    return [edit];
  }
}

function findImageItem(dataTransfer: vscode.DataTransfer): vscode.DataTransferItem | undefined {
  for (const mimeType of IMAGE_MIME_TYPES) {
    const item = dataTransfer.get(mimeType);
    if (item) {
      return item;
    }
  }
  return undefined;
}

function sanitizeFileName(name: string): string {
  const base = path.basename(name).replace(/[^\w.\-]+/g, "-");
  return base || "pasted-image.png";
}
