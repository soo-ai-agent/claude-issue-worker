import { QueryErrorNotice } from "@/components/query/query-error-notice";
import type { SkillPullState } from "@/features/skills/types/skill-pull-state";

export function SkillPullLink({ state }: { state: SkillPullState }) {
  if (state.status === "error") {
    return <QueryErrorNotice error={state.error} />;
  }
  if (state.status === "success") {
    return (
      <p role="status">
        PR 을 열었어요.{" "}
        <a href={state.url} target="_blank" rel="noreferrer">
          PR 보기
        </a>
      </p>
    );
  }
  return null;
}
