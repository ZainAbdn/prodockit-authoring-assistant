import * as vscode from "vscode";

const OPEN_URL_COMMAND = "prodockit._openPreviewUrl";

/**
 * Thin OutputChannel + StatusBarItem wrapper for the parsed `zensical
 * serve` session - a full log stream lives in the Output Channel
 * (students already know that panel from every other tool), the status
 * bar item is just the at-a-glance summary, clickable to open the
 * preview URL once known.
 */
export class StatusBarController implements vscode.Disposable {
  private readonly item: vscode.StatusBarItem;
  private lastUrl: string | undefined;
  private readonly disposables: vscode.Disposable[] = [];

  constructor() {
    this.item = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
    this.item.command = OPEN_URL_COMMAND;
    this.disposables.push(
      this.item,
      vscode.commands.registerCommand(OPEN_URL_COMMAND, () => {
        if (this.lastUrl) {
          vscode.env.openExternal(vscode.Uri.parse(this.lastUrl));
        }
      })
    );
  }

  setStopped(): void {
    this.item.text = "$(circle-slash) Zensical: stopped";
    this.item.tooltip = "Prodockit: click 'Prodockit: Start Preview' to run zensical serve";
    this.item.show();
  }

  setBuilding(): void {
    this.item.text = "$(sync~spin) Zensical: building...";
    this.item.tooltip = this.lastUrl ?? "Building...";
    this.item.show();
  }

  setRunning(url?: string): void {
    if (url) {
      this.lastUrl = url;
    }
    this.item.text = this.lastUrl
      ? `$(check) Zensical: ${this.lastUrl.replace(/^https?:\/\//, "")}`
      : "$(check) Zensical: running";
    this.item.tooltip = this.lastUrl
      ? `Click to open ${this.lastUrl}`
      : "zensical serve is running";
    this.item.show();
  }

  setError(): void {
    this.item.text = "$(error) Zensical: build failed";
    this.item.tooltip = "Prodockit: see the 'Prodockit: Preview' output channel for details";
    this.item.show();
  }

  dispose(): void {
    this.disposables.forEach((d) => d.dispose());
  }
}
