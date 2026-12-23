import type { JSX } from "react";
import { Link, useOutletContext, useParams } from "react-router-dom";

import type { SharedSkill } from "@/api/shared-skills";
import { Icon, IconName } from "@/components/ui/icon";
import { SKILLS_PATH, skillPath, TOKEN_PATH } from "@/config/dashboard";
import { SharedSkillDeleteButton } from "@/features/settings/components/shared-skill-delete-button";
import { SkillsGate } from "@/features/settings/components/skills-gate";
import type { ConnectedSkills, SkillsOutlet } from "@/features/settings/types/skills-outlet";
import { findSkill } from "@/features/settings/utils/shared-skills";
import { SkillDocument } from "@/features/skills/components/skill-document";
import { SkillNotFound } from "@/features/skills/components/skill-not-found";
import styles from "@styles/app/routes/skills/detail.module.css";

function SkillDetail({ connected, skill }: { connected: ConnectedSkills; skill: SharedSkill }): JSX.Element {
  const editPath: string | undefined = connected.canWrite ? skillPath(skill.group, skill.name, "edit") : undefined;
  return (
    <>
      <div className={styles.titleRow}>
        <Link className={styles.back} to={`${SKILLS_PATH}/list`} aria-label="스킬 목록으로">
          <Icon name={IconName.ARROW_LEFT} />
        </Link>
        <h2>{skill.name}</h2>
        <span className={styles.group}>그룹 <code className="data">{skill.group}</code></span>
      </div>
      {connected.canWrite
        ? (
          <div className={styles.actions}>
            <Link className="button" to={skillPath(skill.group, skill.name, "edit")}>고치기</Link>
            <SharedSkillDeleteButton repo={connected.repo} skill={skill} values={connected.values} />
            <span className={styles.note}>고치거나 지우면 바로 바뀌지 않고 스킬 저장소에 PR 로 올라가요.</span>
          </div>
        )
        : (
          <p className={styles.note}>
            지금 토큰은 읽기만 할 수 있어 고치거나 지울 수 없어요. 쓰기 권한이 있는 <Link to={TOKEN_PATH}>토큰으로 바꾸면</Link> 고칠 수 있어요.
          </p>
        )}
      <div className={styles.documents}>
        <SkillDocument
          repo={connected.repo}
          readRef={connected.readRef}
          path={`${skill.path}/SKILL.md`}
          editPath={editPath}
          title="SKILL.md"
          description="Claude 가 읽고 따르는 규칙이에요. 맨 위 name 과 description 으로 언제 쓸지 정해요."
        />
        <SkillDocument
          repo={connected.repo}
          readRef={connected.readRef}
          path={`${skill.path}/PURPOSE.md`}
          editPath={editPath}
          title="PURPOSE.md"
          description="사람이 읽는 근거예요. 출처와 맡는 일, 맡지 않는 일을 적어요."
        />
      </div>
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
