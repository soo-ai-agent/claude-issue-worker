export interface LogTarget {
  readonly kind: "issue" | "pr";
  readonly number: number;
}
