export interface HeadingEntry {
  id: string;
  text: string;
  file: string;
  line: number;
  explicit: boolean;
}

export interface GlossaryEntry {
  id: string;
  term: string;
  kind: "acronym" | "glossary";
  definition: string;
  file: string;
  line: number;
}

export interface BibEntry {
  key: string;
  entryType: string;
  author?: string;
  title?: string;
  year?: string;
  file: string;
}

export interface ProdockitConfig {
  registeredExtensions: Set<string>;
  bibFile?: string;
  cslStyle?: string;
}

export interface WorkspaceIndex {
  headings: HeadingEntry[];
  glossaryTerms: GlossaryEntry[];
  bibEntries: BibEntry[];
  /** \cite{key} keys actually used anywhere in docs/*.md - see indexer.ts. */
  usedCiteKeys: Set<string>;
  /** \gls{id} ids actually used anywhere in docs/*.md - see indexer.ts. */
  usedGlossaryIds: Set<string>;
}
