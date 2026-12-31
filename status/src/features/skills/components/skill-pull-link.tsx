import type { JSX } from "react";
import type { UseMutationResult } from "@tanstack/react-query";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import type { SkillChange } from "@/features/skills/types/skill-change";

export function SkillPullLink({ saving }: { saving: UseMutationResult<string, Error, SkillChange> }): JSX.Element {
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
  return <></>;
}
