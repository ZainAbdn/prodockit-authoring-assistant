export interface TableBlockOptions {
  columns: number;
  rows: number;
  caption: string;
}

/**
 * Builds a Markdown table of the given shape, preceded by the
 * `pd-table-caption`-shaped block (`| <` baked in, same reasoning as that
 * snippet - omitting it silently moves the caption below the table
 * instead of above, a documented footgun). Column headers are placeholder
 * text ("Column 1", "Column 2", ...) and cells are empty - meant to be
 * filled in after insertion, not a data-entry wizard.
 */
export function buildTableBlock(options: TableBlockOptions): string {
  const { columns, rows, caption } = options;
  const headerCells = Array.from({ length: columns }, (_, i) => `Column ${i + 1}`);
  const headerRow = `| ${headerCells.join(" | ")} |`;
  const separatorRow = `| ${Array.from({ length: columns }, () => ":---").join(" | ")} |`;
  const bodyRows = Array.from(
    { length: rows },
    () => `| ${Array.from({ length: columns }, () => " ").join(" | ")} |`
  );

  return [
    "/// table-caption | <",
    caption,
    "///",
    "",
    headerRow,
    separatorRow,
    ...bodyRows,
  ].join("\n");
}
