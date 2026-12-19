import type { UseMutationResult } from "@tanstack/react-query";
import type { JSX } from "react";

import type { SkillChange } from "@/api/shared-skills";
import { QueryErrorNotice } from "@/components/query/query-error-notice";

/** 스킬 PR 을 연 결과입니다. 열었으면 PR 주소를, 실패하면 이유를 보여 줍니다. */
export function SkillPullLink({ save }: { save: UseMutationResult<string, Error, SkillChange> }): JSX.Element | null {
  if (save.isError) {
    return <QueryErrorNotice error={save.error} />;
  }
  if (save.isSuccess) {
    return <p role="status">PR 을 열었어요. <a href={save.data} target="_blank" rel="noreferrer">PR 보기</a></p>;
  }
  return null;
}
