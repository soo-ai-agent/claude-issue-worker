import type { JSX } from "react";
import { Link } from "react-router-dom";

import { SKILLS_PATH } from "@/config/dashboard";
import { SkillsNotice } from "@/features/skills/components/skills-notice";

/** 주소의 그룹이나 이름이 틀렸거나, 읽는 버전에 그 스킬이 없을 때 보여 줍니다. */
export function SkillNotFound(): JSX.Element {
  return (
    <SkillsNotice title="이 버전에는 없는 스킬이에요.">
      이름이 바뀌었거나 아직 합쳐지지 않은 PR 에만 있을 수 있어요. <Link to={`${SKILLS_PATH}/list`}>스킬 목록</Link>에서 다시 골라 주세요.
    </SkillsNotice>
  );
}
