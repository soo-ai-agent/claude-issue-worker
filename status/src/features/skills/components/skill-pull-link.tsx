import type { UseMutationResult } from "@tanstack/react-query";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import type { SkillChange } from "@/features/skills/types";

// 스킬을 바꾸는 PR 을 올린 결과. 올렸으면 PR 주소를, 실패했으면 까닭을 보인다
export function SkillPullLink({
  saving,
}: {
  saving: UseMutationResult<string, Error, SkillChange>;
}) {
  if (saving.isError) {
    return <QueryErrorNotice error={saving.error} />;
  }
  if (saving.isSuccess) {
    return (
      <p role="status">
        PR 을 열었어요.{" "}
        <a href={saving.data} target="_blank" rel="noreferrer">
          PR 보기
        </a>
      </p>
    );
  }
  return null;
}
