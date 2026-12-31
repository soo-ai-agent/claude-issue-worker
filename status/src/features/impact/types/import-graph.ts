import type { FileIndex } from "@/features/impact/types/file-index";

export interface ImportGraph {
  sha: string;
  tooLarge: boolean;
  files: string[];
  importers: FileIndex[][];
  tests: Set<FileIndex>;
  ambient: Set<FileIndex>;
  unresolved: Map<FileIndex, number>;
  hidden: number;
  brokenConfigs: number;
  unparsed: number;
  scanned: number;
}
