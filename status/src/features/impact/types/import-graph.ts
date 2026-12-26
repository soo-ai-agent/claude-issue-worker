export interface ImportGraph {
  readonly sha: string;
  readonly tooLarge: boolean;
  readonly files: readonly string[];
  readonly importers: readonly (readonly number[])[];
  readonly tests: ReadonlySet<number>;
  readonly ambient: ReadonlySet<number>;
  readonly unresolved: ReadonlyMap<number, number>;
  readonly hidden: number;
  readonly brokenConfigs: number;
  readonly unparsed: number;
  readonly scanned: number;
}
