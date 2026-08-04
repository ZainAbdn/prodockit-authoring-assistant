import { ChildProcessWithoutNullStreams, spawn } from "child_process";
import * as vscode from "vscode";
import { StatusBarController } from "./outputChannel";

const EXISTING_TASK_LABEL = "Zensical: Serve (live preview)";

// Classifiers grounded in real `zensical serve` stdout, captured directly
// against this repo (both a Pandoc-missing failure and, after installing
// Pandoc, a real success + rebuild-on-save cycle) rather than assumed:
//   Serving /path/to/public on http://localhost:8000
//   Build started
//   No issues found                        <- success
//   Python error: BibliographyError: ...   <- failure, followed by a traceback
const SERVING_RE = /^Serving .+ on (https?:\/\/\S+)\/?$/;
const BUILD_STARTED_RE = /^Build started$/;
const SUCCESS_RE = /^No issues found$/;
const ERROR_RE = /^Python error:/;

/**
 * Runs `zensical serve` itself via a CustomExecution/Pseudoterminal-backed
 * Task - still looks like a normal integrated terminal - so its raw
 * stdout can be classified line-by-line into the Output Channel and
 * status bar. Guards against double-serving by checking for the existing
 * `.vscode/tasks.json` "Zensical: Serve (live preview)" task first: if
 * that's already running, `zensical serve` would just fail on the bound
 * port, so this points at its terminal instead of starting a competing
 * process.
 */
export class ServeController implements vscode.Disposable {
  private readonly outputChannel: vscode.OutputChannel;
  private readonly statusBar: StatusBarController;
  private execution: vscode.TaskExecution | undefined;
  private readonly disposables: vscode.Disposable[] = [];
  private readonly onDidChangeStateEmitter = new vscode.EventEmitter<void>();
  readonly onDidChangeState = this.onDidChangeStateEmitter.event;

  constructor() {
    this.outputChannel = vscode.window.createOutputChannel("Prodockit: Preview");
    this.statusBar = new StatusBarController();
    this.statusBar.setStopped();
    this.disposables.push(this.outputChannel, this.statusBar, this.onDidChangeStateEmitter);
  }

  isRunning(): boolean {
    return this.execution !== undefined;
  }

  async start(): Promise<void> {
    if (this.execution) {
      vscode.window.showInformationMessage("Prodockit: preview is already running.");
      return;
    }
    const existingTask = vscode.tasks.taskExecutions.find(
      (execution) => execution.task.name === EXISTING_TASK_LABEL
    );
    if (existingTask) {
      vscode.window.showInformationMessage(
        `Prodockit: "${EXISTING_TASK_LABEL}" is already running in a terminal - open that instead of starting a second server on the same port.`
      );
      return;
    }

    const root = vscode.workspace.workspaceFolders?.[0];
    if (!root) {
      vscode.window.showWarningMessage("Prodockit: open this repo as a workspace folder first.");
      return;
    }

    const config = vscode.workspace.getConfiguration("prodockit");
    const devAddr = config.get<string>("serve.devAddr", "localhost:8000");
    const openBrowser = config.get<boolean>("serve.openBrowser", false);
    const args = ["serve", "-a", devAddr, ...(openBrowser ? ["-o"] : [])];

    this.outputChannel.clear();
    this.outputChannel.show(true);
    this.statusBar.setBuilding();

    const task = new vscode.Task(
      { type: "prodockit-serve" },
      root,
      "Prodockit: Preview (parsed)",
      "prodockit",
      new vscode.CustomExecution(async () => new ZensicalPty(root.uri.fsPath, args, this.handleLine.bind(this)))
    );
    task.isBackground = true;
    task.presentationOptions = { reveal: vscode.TaskRevealKind.Never, panel: vscode.TaskPanelKind.Dedicated };

    this.execution = await vscode.tasks.executeTask(task);
    this.onDidChangeStateEmitter.fire();
    const endListener = vscode.tasks.onDidEndTask((event) => {
      if (event.execution === this.execution) {
        this.execution = undefined;
        this.statusBar.setStopped();
        this.onDidChangeStateEmitter.fire();
        endListener.dispose();
      }
    });
    this.disposables.push(endListener);
  }

  stop(): void {
    if (!this.execution) {
      vscode.window.showInformationMessage("Prodockit: preview isn't running.");
      return;
    }
    this.execution.terminate();
    this.execution = undefined;
    this.statusBar.setStopped();
    this.onDidChangeStateEmitter.fire();
  }

  private handleLine(line: string): void {
    this.outputChannel.appendLine(line);
    const servingMatch = SERVING_RE.exec(line);
    if (servingMatch) {
      this.statusBar.setRunning(servingMatch[1]);
    } else if (BUILD_STARTED_RE.test(line)) {
      this.statusBar.setBuilding();
    } else if (SUCCESS_RE.test(line)) {
      this.statusBar.setRunning();
    } else if (ERROR_RE.test(line)) {
      this.statusBar.setError();
    }
    // Any other line (warnings like mkdocstrings' inventory-fetch notice,
    // traceback frames, etc.) is echoed to the Output Channel above and
    // otherwise ignored by the classifier - degrading gracefully rather
    // than assuming a rigid, version-pinned log format.
  }

  dispose(): void {
    this.execution?.terminate();
    this.disposables.forEach((d) => d.dispose());
  }
}

class ZensicalPty implements vscode.Pseudoterminal {
  private readonly writeEmitter = new vscode.EventEmitter<string>();
  private readonly closeEmitter = new vscode.EventEmitter<number>();
  readonly onDidWrite = this.writeEmitter.event;
  readonly onDidClose = this.closeEmitter.event;
  private child: ChildProcessWithoutNullStreams | undefined;
  private buffer = "";

  constructor(
    private readonly cwd: string,
    private readonly args: string[],
    private readonly onLine: (line: string) => void
  ) {}

  open(): void {
    try {
      this.child = spawn("zensical", this.args, {
        cwd: this.cwd,
        shell: process.platform === "win32",
      });
    } catch (err) {
      this.writeLine(`Failed to start zensical: ${(err as Error).message}`);
      this.closeEmitter.fire(1);
      return;
    }
    this.child.stdout.on("data", (data: Buffer) => this.handleChunk(data));
    this.child.stderr.on("data", (data: Buffer) => this.handleChunk(data));
    this.child.on("error", (err) => {
      this.writeLine(`Failed to start zensical: ${err.message}. Is it on PATH (activate the venv)?`);
      this.closeEmitter.fire(1);
    });
    this.child.on("close", (code) => this.closeEmitter.fire(code ?? 0));
  }

  close(): void {
    this.child?.kill();
  }

  private handleChunk(data: Buffer): void {
    this.writeEmitter.fire(data.toString().replace(/\n/g, "\r\n"));
    this.buffer += data.toString();
    const lines = this.buffer.split(/\r?\n/);
    this.buffer = lines.pop() ?? "";
    for (const line of lines) {
      this.onLine(line);
    }
  }

  private writeLine(text: string): void {
    this.writeEmitter.fire(`${text}\r\n`);
    this.onLine(text);
  }
}
