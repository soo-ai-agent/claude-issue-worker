export type SkillPullState =
  | { status: "idle" }
  | { status: "pending" }
  | { status: "error"; error: Error }
  | { status: "success"; url: string };
