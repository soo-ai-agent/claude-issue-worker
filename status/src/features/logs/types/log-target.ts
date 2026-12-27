export interface LogTarget {
  kind: "issue" | "pr";
  number: number;
}
