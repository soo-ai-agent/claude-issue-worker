import type { UseMutationResult } from "@tanstack/react-query";
import { type FormEvent, type JSX, useState } from "react";
import { Link } from "react-router-dom";

import type { SharedSkill, SkillChange } from "@/api/shared-skills";
import { SkillPullLink } from "@/features/settings/components/skill-pull-link";
import { useChangeSharedSkill } from "@/features/settings/hooks/use-change-shared-skill";
import {
  checkNewSkillName, purposeTemplate, SkillAction, skillTemplate,
} from "@/features/settings/utils/shared-skills";
import styles from "@styles/app/routes/settings/settings.module.css";
import skillStyles from "@styles/features/settings/components/shared-skills.module.css";

/** SKILL.md 와 PURPOSE.md 틀로 새 스킬을 만드는 PR 을 올립니다. backTo 는 돌아갈 목록 화면입니다. */
export function SharedSkillCreateForm(props: { repo: string; skills: readonly SharedSkill[]; backTo: string }): JSX.Element {
  const groups: string[] = [...new Set(props.skills.map((skill: SharedSkill) => skill.group))];
  const [group, setGroup] = useState<string>(groups[0] ?? "common");
  const [name, setName] = useState<string>("");
  const [description, setDescription] = useState<string>("");
  const [problem, setProblem] = useState<string | null>(null);
  const save: UseMutationResult<string, Error, SkillChange> = useChangeSharedSkill();

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const found: string | null = checkNewSkillName(name, props.skills.map((skill: SharedSkill) => skill.name));
    setProblem(found);
    if (found !== null) {
      return;
    }
    const folder: string = `skills/${group}/${name}`;
    save.mutate({
      repo: props.repo,
      action: SkillAction.CREATE,
      group: group,
      name: name,
      files: [
        { path: `${folder}/SKILL.md`, text: skillTemplate(name, description.trim()) },
        { path: `${folder}/PURPOSE.md`, text: purposeTemplate(name) },
      ],
    });
  }

  return (
    <form className={styles.card} onSubmit={submit}>
      <h3>새 스킬</h3>
      <div className={styles.form}>
        <label className={styles.field}>
          그룹
          <select value={group} onChange={(event): void => setGroup(event.target.value)}>
            {(groups.length === 0 ? ["common"] : groups).map((found: string) => <option key={found} value={found}>{found}</option>)}
          </select>
        </label>
        <label className={styles.field}>
          이름
          <input required placeholder="commit-convention" value={name} onChange={(event): void => setName(event.target.value)} />
        </label>
      </div>
      <label className={styles.field}>
        설명
        <input
          required
          placeholder="언제 이 스킬을 쓰는지 한 줄로 적어요."
          value={description}
          onChange={(event): void => setDescription(event.target.value)}
        />
      </label>
      <span className={styles.description}>SKILL.md 와 PURPOSE.md 틀을 만들어 PR 로 올려요. 본문은 PR 을 머지하기 전에 채워요.</span>
      {problem === null ? null : <p role="alert">{problem}</p>}
      <div className={`${styles.row} ${skillStyles.formActions}`}>
        <Link className="button" to={props.backTo}>{save.isSuccess ? "목록으로 돌아가기" : "그만두기"}</Link>
        <button type="submit" data-variant="primary" disabled={save.isPending || save.isSuccess}>PR 올리기</button>
      </div>
      <SkillPullLink save={save} />
    </form>
  );
}
