export interface WorkspaceTarget {
  readonly kind: "workspace";
  readonly name: string;
  readonly thread: string | null;
}
