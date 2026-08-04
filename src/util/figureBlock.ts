export interface FigureBlockOptions {
  altText: string;
  relativePath: string;
  width?: string;
  screenshot?: boolean;
  caption: string;
}

/**
 * Builds the exact markdown shape `.vscode/prodockit.code-snippets`' own
 * `pd-figure`/`pd-screenshot` snippets produce - the single source of
 * truth shared by the insertImage command and the image paste provider,
 * so both stay byte-identical to what a student would get by typing the
 * snippet prefix by hand.
 */
export function buildFigureBlock(options: FigureBlockOptions): string {
  const { altText, relativePath, width, screenshot, caption } = options;
  const attrs = [width ? `width="${width}"` : null, screenshot ? ".screenshot" : null]
    .filter((part): part is string => Boolean(part))
    .join(" ");
  const imageLine = attrs
    ? `![${altText}](${relativePath}){ ${attrs} }`
    : `![${altText}](${relativePath})`;

  return [imageLine, "/// figure-caption", caption, "///"].join("\n");
}
