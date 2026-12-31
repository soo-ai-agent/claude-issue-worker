import type { UseMutationResult } from "@tanstack/react-query";
import { type FormEvent, useState, type ChangeEvent, type JSX } from "react";
import { Link } from "react-router";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { SKILLS_LIST_PATH, TOKEN_PATH } from "@/config/paths";
import { SkillPullLink } from "@/features/skills/components/skill-pull-link";
import { SkillsUnavailable } from "@/features/skills/components/skills-unavailable";
import styles from "@/features/skills/components/skills-card.module.css";
import skillStyles from "@/features/skills/components/shared-skills.module.css";
import { useChangeSharedSkill } from "@/features/skills/hooks/use-change-shared-skill";
import { useConnectedSkills, type ConnectedSkills } from "@/features/skills/hooks/use-connected-skills";
import { getNewNameProblem, makePurposeTemplate, makeSkillTemplate } from "@/features/skills/utils/shared-skills";
import type { SharedSkill } from "@/features/skills/types/shared-skill";
import { SkillAction } from "@/features/skills/types/skill-action";
import type { SkillChange } from "@/features/skills/types/skill-change";
import type { SkillsUnavailableView } from "@/features/skills/types/skills-unavailable-view";

const DEFAULT_GROUP: string = "common";

export function NewSkillRoute(): JSX.Element {
  const connected: SkillsUnavailableView | ConnectedSkills = useConnectedSkills();
  const saving: UseMutationResult<string, Error, SkillChange> = useChangeSharedSkill();
  const [pickedGroup, setPickedGroup] = useState<string>();
  const [name, setName] = useState<string>("");
  const [description, setDescription] = useState<string>("");
  const [nameProblem, setNameProblem] = useState<string | null>(null);

  if (connected.status !== "success") {
    return <SkillsUnavailable view={connected} />;
  }
  const { repo, skills, canWrite }: ConnectedSkills = connected;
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
  const foundGroups: string[] = [...new Set(skills.map((skill: SharedSkill): string => skill.group))];
  const groups: string[] = foundGroups.length === 0 ? [DEFAULT_GROUP] : foundGroups;
  const group: string = pickedGroup ?? groups[0];

  function openPull(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const usedNames: string[] = skills.map((skill: SharedSkill): string => skill.name);
    const problem: string | null = getNewNameProblem(name, usedNames);
    setNameProblem(problem);
    if (problem !== null) {
      return;
    }
    const folder: string = `skills/${group}/${name}`;
    saving.mutate({
      repo,
      action: SkillAction.CREATE,
      group,
      name,
      files: [
        {
          path: `${folder}/SKILL.md`,
          text: makeSkillTemplate(name, description.trim()),
          sha: null,
        },
        { path: `${folder}/PURPOSE.md`, text: makePurposeTemplate(name), sha: null },
      ],
    });
  }

  return (
    <form className={styles.card} onSubmit={openPull}>
      <h3>새 스킬</h3>
      <div className={styles.form}>
        <label className={styles.field}>
          그룹
          <select value={group} onChange={(event: ChangeEvent<HTMLSelectElement, HTMLSelectElement>): void => setPickedGroup(event.target.value)}>
            {groups.map(
              (option: string): JSX.Element => (
                <option key={option} value={option}>
                  {option}
                </option>
              ),
            )}
          </select>
        </label>
        <label className={styles.field}>
          이름
          <input required placeholder="예: my-skill" value={name} onChange={(event: ChangeEvent<HTMLInputElement, HTMLInputElement>): void => setName(event.target.value)} />
        </label>
      </div>
      <label className={styles.field}>
        설명
        <input
          required
          placeholder="언제 이 스킬을 쓰는지 한 줄로 적어요."
          value={description}
          onChange={(event: ChangeEvent<HTMLInputElement, HTMLInputElement>): void => setDescription(event.target.value)}
        />
      </label>
      <span className={styles.description}>틀만 만들어 PR 로 올려요. 본문은 병합하기 전에 채워요.</span>
      {nameProblem !== null ? <p role="alert">{nameProblem}</p> : <></>}
      <div className={`${styles.row} ${skillStyles.formActions}`}>
        <Link className="button" to={SKILLS_LIST_PATH}>
          {saving.isSuccess ? "목록으로 돌아가기" : "취소"}
        </Link>
        <Button type="submit" data-variant="primary" disabled={saving.isPending || saving.isSuccess}>
          PR 올리기
        </Button>
      </div>
      <SkillPullLink saving={saving} />
    </form>
  );
}
