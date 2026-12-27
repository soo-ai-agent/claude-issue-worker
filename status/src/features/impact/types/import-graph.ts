export interface ImportGraph {
  sha: string;
  tooLarge: boolean;
  files: string[];
  importers: (number[])[];
  tests: Set<number>;
  ambient: Set<number>;
  unresolved: Map<number, number>;
  hidden: number;
  brokenConfigs: number;
  unparsed: number;
  scanned: number;
}
