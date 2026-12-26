export type SkillsUnavailableView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | { readonly status: "disconnected"; readonly message: string };
