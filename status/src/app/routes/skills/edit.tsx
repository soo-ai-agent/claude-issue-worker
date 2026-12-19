import type { JSX } from "react";
import { Link, useOutletContext, useParams } from "react-router-dom";

import type { SharedSkill } from "@/api/shared-skills";
import { SkillNotFound } from "@/app/routes/skills/skill-not-found";
import { EmptyState } from "@/components/ui/empty-state";
import { skillPath, TOKEN_PATH } from "@/config/dashboard";
import { SharedSkillEditor } from "@/features/settings/components/shared-skill-editor";
import { SkillsGate } from "@/features/settings/components/skills-gate";
import type { ConnectedSkills, SkillsOutlet } from "@/features/settings/types/skills-outlet";
import { findSkill } from "@/features/settings/utils/shared-skills";

export function SkillEditRoute(): JSX.Element {
  const outlet: SkillsOutlet = useOutletContext<SkillsOutlet>();
  const params = useParams();
  return (
    <SkillsGate outlet={outlet}>
      {(connected: ConnectedSkills) => {
        const skill: SharedSkill | undefined = findSkill(connected.skills, params.group, params.name);
        if (skill === undefined) {
          return <SkillNotFound />;
        }
        if (!connected.canWrite) {
          return (
            <EmptyState
              title="지금 토큰으로는 스킬을 고칠 수 없어요."
              description="읽기만 할 수 있는 토큰이에요. 스킬 저장소에 쓰기 권한이 있는 토큰으로 바꾸면 고칠 수 있어요."
              action={<Link className="button" to={TOKEN_PATH}>토큰 바꾸기</Link>}
            />
          );
        }
        return (
          <SharedSkillEditor
            key={skill.path}
            repo={connected.repo}
            defaultBranch={connected.defaultBranch}
            skill={skill}
            backTo={skillPath(skill.group, skill.name)}
          />
        );
      }}
    </SkillsGate>
  );
}
