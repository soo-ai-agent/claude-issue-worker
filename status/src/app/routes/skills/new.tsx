import type { JSX } from "react";
import { useOutletContext } from "react-router-dom";

import { SKILLS_PATH } from "@/config/dashboard";
import { SharedSkillCreateForm } from "@/features/settings/components/shared-skill-create-form";
import { SkillsGate } from "@/features/settings/components/skills-gate";
import type { ConnectedSkills, SkillsOutlet } from "@/features/settings/types/skills-outlet";

export function NewSkillRoute(): JSX.Element {
  const outlet: SkillsOutlet = useOutletContext<SkillsOutlet>();
  return (
    <SkillsGate outlet={outlet}>
      {(connected: ConnectedSkills) => (connected.canWrite
        ? <SharedSkillCreateForm repo={connected.repo} skills={connected.skills} backTo={`${SKILLS_PATH}/list`} />
        : <p>이 토큰은 읽기만 할 수 있어 새 스킬을 올릴 수 없어요.</p>)}
    </SkillsGate>
  );
}
