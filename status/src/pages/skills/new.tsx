// 「새 스킬」 화면. 그룹, 이름, 설명을 적으면 스킬의 틀을 만들어 PR 로 올린다
import { type FormEvent, useState } from "react";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { SKILLS_LIST_PATH, TOKEN_PATH } from "@/config/paths";
import { SkillPullLink } from "@/features/skills/components/skill-pull-link";
import { SkillsUnavailable } from "@/features/skills/components/skills-unavailable";
import styles from "@/features/skills/components/skills-card.module.css";
import skillStyles from "@/features/skills/components/shared-skills.module.css";
import { useChangeSharedSkill } from "@/features/skills/hooks/use-change-shared-skill";
import { useConnectedSkills } from "@/features/skills/hooks/use-connected-skills";
import {
  checkNewSkillName,
  makePurposeTemplate,
  makeSkillTemplate,
} from "@/features/skills/utils/shared-skills";
import { SkillAction } from "@/features/skills/types";

// 저장소에 스킬이 하나도 없을 때 쓰는 그룹
const DEFAULT_GROUP = "common";

export function NewSkillRoute() {
  const connected = useConnectedSkills();
  const saving = useChangeSharedSkill();
  // 고르기 전에는 첫 그룹을 쓴다
  const [pickedGroup, setPickedGroup] = useState<string>();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [nameProblem, setNameProblem] = useState<string | null>(null);

  if (connected.status !== "success") {
    return <SkillsUnavailable view={connected} />;
  }
  const { repo, skills, canWrite } = connected;
  if (!canWrite) {
    return (
      <EmptyState
        title="지금 토큰으로는 새 스킬을 올릴 수 없어요."
        description="스킬 저장소에 쓰기 권한이 있는 토큰으로 바꾸면 올릴 수 있어요."
        action={
          <Link className="button" to={TOKEN_PATH}>
            토큰 바꾸기
          </Link>
        }
      />
    );
  }
  const foundGroups = [...new Set(skills.map((skill) => skill.group))];
  const groups = foundGroups.length === 0 ? [DEFAULT_GROUP] : foundGroups;
  const group = pickedGroup ?? groups[0];

  function openPull(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const usedNames = skills.map((skill) => skill.name);
    const problem = checkNewSkillName(name, usedNames);
    setNameProblem(problem);
    if (problem !== null) {
      return;
    }
    const folder = `skills/${group}/${name}`;
    saving.mutate({
      repo,
      action: SkillAction.CREATE,
      group,
      name,
      files: [
        { path: `${folder}/SKILL.md`, text: makeSkillTemplate(name, description.trim()) },
        { path: `${folder}/PURPOSE.md`, text: makePurposeTemplate(name) },
      ],
    });
  }

  return (
    <form className={styles.card} onSubmit={openPull}>
      <h3>새 스킬</h3>
      <div className={styles.form}>
        <label className={styles.field}>
          그룹
          <select value={group} onChange={(event) => setPickedGroup(event.target.value)}>
            {groups.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.field}>
          이름
          <input
            required
            placeholder="예: my-skill"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
      </div>
      <label className={styles.field}>
        설명
        <input
          required
          placeholder="언제 이 스킬을 쓰는지 한 줄로 적어요."
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </label>
      <span className={styles.description}>
        틀만 만들어 PR 로 올려요. 본문은 병합하기 전에 채워요.
      </span>
      {nameProblem !== null && <p role="alert">{nameProblem}</p>}
      <div className={`${styles.row} ${skillStyles.formActions}`}>
        <Link className="button" to={SKILLS_LIST_PATH}>
          {saving.isSuccess ? "목록으로 돌아가기" : "취소"}
        </Link>
        <Button
          type="submit"
          data-variant="primary"
          disabled={saving.isPending || saving.isSuccess}
        >
          PR 올리기
        </Button>
      </div>
      <SkillPullLink saving={saving} />
    </form>
  );
}
