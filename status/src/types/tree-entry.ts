export interface TreeEntry {
  readonly path: string;
  readonly type: string;
  readonly size?: number;
  readonly sha?: string;
  readonly mode?: string;
}
