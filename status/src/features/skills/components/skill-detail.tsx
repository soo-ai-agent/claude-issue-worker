import type { JSX } from "react";
import { Link } from "react-router-dom";

import { Icon, IconName } from "@/components/ui/icon";
import { SKILLS_LIST_PATH, skillPath, TOKEN_PATH } from "@/config/paths";
import { SharedSkillDeleteButton } from "@/features/skills/components/shared-skill-delete-button";
import { SkillDocument } from "@/features/skills/components/skill-document";
import { SkillNotFound } from "@/features/skills/components/skill-not-found";
import { SkillsUnavailable } from "@/features/skills/components/skills-unavailable";
import { type SkillDetailView, useSkillDetail } from "@/features/skills/hooks/use-skill-detail";
import styles from "./skill-detail.module.css";

/** 공유 스킬 하나의 SKILL.md 와 PURPOSE.md 를 보여 주고, 쓸 수 있으면 고치기와 지우기를 둡니다. */
export function SkillDetail({ group, name }: { group: string; name: string }): JSX.Element {
  const detail: SkillDetailView = useSkillDetail(group, name);
  if (detail.status === "missing") {
    return <SkillNotFound />;
  }
  if (detail.status !== "success") {
    return <SkillsUnavailable view={detail} />;
  }
  const { connected, skill } = detail;
  const editPath: string | undefined = connected.canWrite ? skillPath(skill.group, skill.name, "edit") : undefined;
  return (
    <>
      <div className={styles.titleRow}>
        <Link className={styles.back} to={SKILLS_LIST_PATH} aria-label="스킬 목록으로">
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
            <span className={styles.note}>고치거나 지우면 PR 로 올라가요.</span>
          </div>
        )
        : (
          <p className={styles.note}>
            읽기 전용 토큰이라 고치거나 지울 수 없어요. <Link to={TOKEN_PATH}>토큰 바꾸기</Link>
          </p>
        )}
      <div className={styles.documents}>
        <SkillDocument
          repo={connected.repo}
          readRef={connected.readRef}
          path={`${skill.path}/SKILL.md`}
          editPath={editPath}
          title="SKILL.md"
          description="Claude 가 읽고 따르는 규칙이에요."
        />
        <SkillDocument
          repo={connected.repo}
          readRef={connected.readRef}
          path={`${skill.path}/PURPOSE.md`}
          editPath={editPath}
          title="PURPOSE.md"
          description="사람이 읽는 근거예요."
        />
      </div>
    </>
  );
}
