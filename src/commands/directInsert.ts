import { insertTextAtCursor } from "../util/insertText";

/**
 * Direct, argument-driven counterparts to the QuickPick-based insert
 * commands - used by the sidebar tree view, where the item to insert is
 * already known from what was clicked, so there's no picker step. Not
 * declared in package.json's contributes.commands (no reason to show
 * "insert this specific id" in the Command Palette with no argument to
 * give it) - registered in code only, invoked via each tree item's own
 * `command` property.
 */
export function createInsertReferenceByIdCommand() {
  return async (id: string, autoref = false): Promise<void> => {
    await insertTextAtCursor(`\\${autoref ? "autoref" : "ref"}{${id}}`);
  };
}

export function createInsertCitationByKeyCommand() {
  return async (key: string): Promise<void> => {
    await insertTextAtCursor(`\\cite{${key}}`);
  };
}

export function createInsertGlossaryTermByIdCommand() {
  return async (id: string): Promise<void> => {
    await insertTextAtCursor(`\\gls{${id}}`);
  };
}
