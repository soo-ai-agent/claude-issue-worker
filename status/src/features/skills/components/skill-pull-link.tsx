import type { JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import type { SkillPullState } from "@/features/skills/types/skill-pull-state";

/** 스킬 PR 을 연 결과입니다. 열었으면 PR 주소를, 실패하면 이유를 보여 줍니다. */
export function SkillPullLink({ state }: { state: SkillPullState }): JSX.Element {
  if (state.status === "error") {
    return <QueryErrorNotice error={state.error} />;
  }
  if (state.status === "success") {
    return <p role="status">PR 을 열었어요. <a href={state.url} target="_blank" rel="noreferrer">PR 보기</a></p>;
  }
  return <></>;
}
