/** 스킬 PR 을 올린 상태입니다. 올렸으면 PR 주소가, 실패하면 그 오류가 있어요. */
export type SkillPullState =
  | { readonly status: "idle" }
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | { readonly status: "success"; readonly url: string };
