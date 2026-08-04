import * as path from "path";
import * as vscode from "vscode";

export function getWorkspaceRoot(): vscode.WorkspaceFolder | undefined {
  return vscode.workspace.workspaceFolders?.[0];
}

export function getAssetsDir(): string {
  const config = vscode.workspace.getConfiguration("prodockit");
  return config.get<string>("assetsDir", "docs/assets");
}

export function getAssetsDirUri(): vscode.Uri | undefined {
  const root = getWorkspaceRoot();
  if (!root) {
    return undefined;
  }
  return vscode.Uri.joinPath(root.uri, ...getAssetsDir().split("/"));
}

/**
 * Path from `fromFile`'s own directory to `toFile`, POSIX-separated -
 * matches how every `docs/*.md` page already references `docs/assets/...`
 * relative to itself (confirmed convention, not `docs/images/`).
 */
export function relativeMarkdownPath(fromFile: vscode.Uri, toFile: vscode.Uri): string {
  const fromDir = path.dirname(fromFile.fsPath);
  const rel = path.relative(fromDir, toFile.fsPath);
  return rel.split(path.sep).join("/");
}

/**
 * Appends `-1`, `-2`, ... before the extension until `candidate` doesn't
 * already exist under `dirUri`, so a pasted/inserted image never silently
 * overwrites an existing asset with the same name.
 */
export async function uniqueDestination(
  dirUri: vscode.Uri,
  candidateName: string
): Promise<vscode.Uri> {
  const ext = path.extname(candidateName);
  const base = candidateName.slice(0, candidateName.length - ext.length);
  let attempt = 0;
  while (true) {
    const name = attempt === 0 ? candidateName : `${base}-${attempt}${ext}`;
    const uri = vscode.Uri.joinPath(dirUri, name);
    try {
      await vscode.workspace.fs.stat(uri);
      attempt++;
    } catch {
      return uri;
    }
  }
}
