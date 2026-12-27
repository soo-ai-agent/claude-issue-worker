export type SkillsUnavailableView =
  | { status: "pending" }
  | { status: "error"; error: Error }
  | { status: "disconnected"; message: string };
