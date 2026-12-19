import type { JSX } from "react";
import { Link, useOutletContext, useParams } from "react-router-dom";

import type { SharedSkill } from "@/api/shared-skills";
import { SkillNotFound } from "@/app/routes/skills/skill-not-found";
import { Icon, IconName } from "@/components/ui/icon";
import { SKILLS_PATH, skillPath } from "@/config/dashboard";
import { SharedSkillDeleteButton } from "@/features/settings/components/shared-skill-delete-button";
import { SharedSkillDocument } from "@/features/settings/components/shared-skill-document";
import { SkillsGate } from "@/features/settings/components/skills-gate";
import type { ConnectedSkills, SkillsOutlet } from "@/features/settings/types/skills-outlet";
import { findSkill } from "@/features/settings/utils/shared-skills";
import layoutStyles from "@styles/app/routes/issues/issue/issue-layout.module.css";
import styles from "@styles/app/routes/settings/settings.module.css";

function SkillDetail({ connected, skill }: { connected: ConnectedSkills; skill: SharedSkill }): JSX.Element {
  return (
    <>
      <div className={layoutStyles.titleRow}>
        <Link className={layoutStyles.back} to={`${SKILLS_PATH}/list`} aria-label="스킬 목록으로">
          <Icon name={IconName.ARROW_LEFT} />
        </Link>
        <h2>{skill.name}</h2>
        <span className={styles.description}>{skill.group}</span>
      </div>
      {connected.canWrite
        ? (
          <div className={styles.row}>
            <Link className="button" to={skillPath(skill.group, skill.name, "edit")}>고치기</Link>
            <SharedSkillDeleteButton repo={connected.repo} skill={skill} values={connected.values} />
          </div>
        )
        : <p className={styles.description}>이 토큰은 읽기만 할 수 있어 고치거나 지울 수 없어요.</p>}
      <SharedSkillDocument repo={connected.repo} readRef={connected.readRef} path={`${skill.path}/SKILL.md`} title="SKILL.md" />
      <SharedSkillDocument repo={connected.repo} readRef={connected.readRef} path={`${skill.path}/PURPOSE.md`} title="PURPOSE.md" />
    </>
  );
}

export function SkillDetailRoute(): JSX.Element {
  const outlet: SkillsOutlet = useOutletContext<SkillsOutlet>();
  const params = useParams();
  return (
    <SkillsGate outlet={outlet}>
      {(connected: ConnectedSkills) => {
        const skill: SharedSkill | undefined = findSkill(connected.skills, params.group, params.name);
        return skill === undefined ? <SkillNotFound /> : <SkillDetail key={skill.path} connected={connected} skill={skill} />;
      }}
    </SkillsGate>
  );
}
