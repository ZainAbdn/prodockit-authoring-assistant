import * as vscode from "vscode";
import { findNavSections, insertNewTopLevelSection, insertPageIntoSection } from "../util/navEditor";
import { getWorkspaceRoot } from "../util/workspacePaths";

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^\w\s-]/g, "")
      .replace(/[\s_]+/g, "-")
      .replace(/^-+|-+$/g, "") || "new-page"
  );
}

function buildPageContent(title: string, isAppendix: boolean): string {
  const year = new Date().getFullYear();
  const frontMatter = isAppendix
    ? ["---", "icon: lucide/file-text", "exclude_from_word_count: true", "is_appendix: true", "---"]
    : ["---", "icon: lucide/file-text", "---"];
  return [
    ...frontMatter,
    "",
    "<!--",
    `# Copyright (c) ${year} Your Name and contributors`,
    "# SPDX-License-Identifier: MIT",
    "-->",
    "",
    "{{ heading_counter_reset(page) }}",
    "",
    `# ${title}`,
    "",
  ].join("\n");
}

/**
 * `prodockit.insertNewPage`: creates a new docs/*.md page AND registers it
 * in zensical.toml's nav array in one step - addresses a real,
 * already-documented footgun (a page not added to nav silently doesn't
 * appear in the build). Since nav is a nested, not-entirely-consistent
 * TOML structure (see util/navEditor.ts), this always asks which section
 * to add the page to rather than guessing, and reveals the edited line in
 * zensical.toml afterward so the result is immediately visible and
 * trivially undoable if the placement isn't what was wanted.
 */
export function createInsertNewPageCommand() {
  return async (): Promise<void> => {
    const root = getWorkspaceRoot();
    if (!root) {
      vscode.window.showWarningMessage("Prodockit: open this repo as a workspace folder first.");
      return;
    }

    const title = await vscode.window.showInputBox({
      prompt: "Page title (shown in the sidebar and as the page's own heading)",
      placeHolder: "e.g. 6. Deployment",
    });
    if (!title) {
      return;
    }

    const defaultFilename = `${slugify(title)}.md`;
    const filename = await vscode.window.showInputBox({
      prompt: "Filename under docs/",
      value: defaultFilename,
      validateInput: (value) =>
        /^[\w-]+\.md$/.test(value) ? undefined : "Use letters/numbers/hyphens and end with .md",
    });
    if (!filename) {
      return;
    }

    const appendixChoice = await vscode.window.showQuickPick(["No", "Yes"], {
      title: "Is this an appendix-style page (like references/acronyms/glossary)?",
      placeHolder: "Sets exclude_from_word_count and is_appendix in the front matter",
    });
    if (appendixChoice === undefined) {
      return;
    }
    const isAppendix = appendixChoice === "Yes";

    const pageUri = vscode.Uri.joinPath(root.uri, "docs", filename);
    try {
      await vscode.workspace.fs.stat(pageUri);
      vscode.window.showErrorMessage(`Prodockit: docs/${filename} already exists.`);
      return;
    } catch {
      // Doesn't exist yet - good, proceed.
    }

    const zensicalUri = vscode.Uri.joinPath(root.uri, "zensical.toml");
    const zensicalBytes = await vscode.workspace.fs.readFile(zensicalUri);
    const zensicalText = Buffer.from(zensicalBytes).toString("utf8");
    const sections = findNavSections(zensicalText);

    const sectionChoice = await vscode.window.showQuickPick(
      [...sections.map((s) => s.name), "New top-level section"],
      {
        title: "Add to which part of the nav (zensical.toml)?",
        placeHolder: "Pick where this page should appear in the sidebar",
      }
    );
    if (!sectionChoice) {
      return;
    }

    const updatedZensicalText =
      sectionChoice === "New top-level section"
        ? insertNewTopLevelSection(zensicalText, title, filename)
        : insertPageIntoSection(zensicalText, sectionChoice, title, filename);

    await vscode.workspace.fs.writeFile(pageUri, Buffer.from(buildPageContent(title, isAppendix), "utf8"));
    await vscode.workspace.fs.writeFile(zensicalUri, Buffer.from(updatedZensicalText, "utf8"));

    // Reveal exactly what changed in zensical.toml rather than editing it
    // silently - a config file worth being conservative with (see
    // navEditor.ts's own docstring for why this is a best-effort text
    // edit, not a full TOML writer).
    const insertedLineIndex = updatedZensicalText
      .split("\n")
      .findIndex((line) => line.includes(`"${filename}"`));
    const zensicalDoc = await vscode.workspace.openTextDocument(zensicalUri);
    const zensicalEditor = await vscode.window.showTextDocument(zensicalDoc, {
      preview: false,
      viewColumn: vscode.ViewColumn.Beside,
    });
    if (insertedLineIndex >= 0) {
      const range = zensicalEditor.document.lineAt(insertedLineIndex).range;
      zensicalEditor.selection = new vscode.Selection(range.start, range.end);
      zensicalEditor.revealRange(range, vscode.TextEditorRevealType.InCenter);
    }
    vscode.window.showInformationMessage(
      `Prodockit: created docs/${filename} and added it to nav under "${sectionChoice}" - please check zensical.toml looks right.`
    );

    const pageDoc = await vscode.workspace.openTextDocument(pageUri);
    await vscode.window.showTextDocument(pageDoc, { preview: false });
  };
}
