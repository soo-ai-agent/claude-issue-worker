export type ConnectCheck =
  | { kind: "none" }
  | { kind: "checking" }
  | { kind: "unreadable" }
  | { kind: "empty" }
  | { kind: "searching" }
  | { kind: "noSkills" }
  | { kind: "found"; skillCount: number; groupCount: number };
