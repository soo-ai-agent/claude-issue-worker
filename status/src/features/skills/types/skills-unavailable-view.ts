/** 공유 스킬 저장소를 아직 쓸 수 없는 상태입니다. disconnected 는 연결하지 않았거나 저장소를 읽지 못한 것이에요. */
export type SkillsUnavailableView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | { readonly status: "disconnected"; readonly message: string };
