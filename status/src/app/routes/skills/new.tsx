import type { JSX } from "react";
import { useOutletContext } from "react-router-dom";

import { SKILLS_PATH } from "@/config/dashboard";
import { SharedSkillCreateForm } from "@/features/settings/components/shared-skill-create-form";
import { SkillsGate } from "@/features/settings/components/skills-gate";
import type { ConnectedSkills, SkillsOutlet } from "@/features/settings/types/skills-outlet";
import { SkillsNotice } from "@/features/skills/components/skills-notice";

export function NewSkillRoute(): JSX.Element {
  const outlet: SkillsOutlet = useOutletContext<SkillsOutlet>();
  return (
    <SkillsGate outlet={outlet}>
      {(connected: ConnectedSkills) => (connected.canWrite
        ? <SharedSkillCreateForm repo={connected.repo} skills={connected.skills} backTo={`${SKILLS_PATH}/list`} />
        : (
          <SkillsNotice title="지금 토큰으로는 새 스킬을 올릴 수 없어요.">
            읽기만 할 수 있는 토큰이에요. 스킬 저장소에 쓰기 권한이 있는 토큰으로 바꾸면 올릴 수 있어요.
          </SkillsNotice>
        ))}
    </SkillsGate>
  );
}
