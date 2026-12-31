import type { JSX } from "react";

import { EmptyState } from "@/components/ui/empty-state";
import { SKILLS_LIST_PATH } from "@/config/paths";
import { ButtonLink } from "@/components/ui/button-link";

export function SkillNotFound(): JSX.Element {
  return (
    <EmptyState
      title="이 버전에는 없는 스킬이에요."
      description="이름이 바뀌었거나 아직 병합하지 않은 PR 에만 있을 수 있어요. 목록에서 다시 골라 주세요."
      action={
        <ButtonLink data-variant="primary" to={SKILLS_LIST_PATH}>
          스킬 목록으로
        </ButtonLink>
      }
    />
  );
}
