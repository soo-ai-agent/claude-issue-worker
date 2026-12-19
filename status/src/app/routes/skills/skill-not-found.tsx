import type { JSX } from "react";
import { Link } from "react-router-dom";

import { EmptyState } from "@/components/ui/empty-state";
import { SKILLS_PATH } from "@/config/dashboard";

/** 주소의 그룹이나 이름이 틀렸거나, 읽는 버전에 그 스킬이 없을 때 보여 줍니다. */
export function SkillNotFound(): JSX.Element {
  return (
    <EmptyState
      title="이 버전에는 없는 스킬이에요."
      description="이름이 바뀌었거나 아직 병합하지 않은 PR 에만 있을 수 있어요. 목록에서 다시 골라 주세요."
      action={<Link className="button" data-variant="primary" to={`${SKILLS_PATH}/list`}>스킬 목록으로</Link>}
    />
  );
}
