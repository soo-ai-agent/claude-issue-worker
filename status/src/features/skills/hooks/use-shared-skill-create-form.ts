import { useState } from "react";

import type { SharedSkill } from "@/features/skills/types/shared-skill";
import { type ChangeSharedSkill, useChangeSharedSkill } from "@/features/skills/hooks/use-change-shared-skill";
import { useConnectedSkills } from "@/features/skills/hooks/use-connected-skills";
import type { ConnectedSkillsView } from "@/features/skills/types/connected-skills-view";
import type { SkillsUnavailableView } from "@/features/skills/types/skills-unavailable-view";
import type { SkillPullState } from "@/features/skills/types/skill-pull-state";
import { checkNewSkillName, purposeTemplate, skillTemplate } from "@/features/skills/utils/shared-skills";
import { SkillAction } from "@/features/skills/types/skill-action";

// 스킬이 하나도 없는 저장소에서 고를 그룹
const DEFAULT_GROUP: string = "common";

export interface SharedSkillCreateFormData {
  readonly status: "success";
  // 고를 수 있는 그룹. 스킬이 없으면 기본 그룹 하나다
  readonly groups: readonly string[];
  readonly group: string;
  readonly name: string;
  readonly description: string;
  readonly changeGroup: (group: string) => void;
  readonly changeName: (name: string) => void;
  readonly changeDescription: (description: string) => void;
  // 이름이 잘못됐으면 고칠 말
  readonly problem: string | null;
  readonly state: SkillPullState;
  readonly submit: () => void;
}

export type SharedSkillCreateFormView =
  | SkillsUnavailableView
  // 토큰이 스킬 저장소에 쓸 수 없다
  | { readonly status: "readonly" }
  | SharedSkillCreateFormData;

/** SKILL.md 와 PURPOSE.md 틀로 새 스킬을 만드는 PR 을 올리는 폼이 쓸 값입니다. */
export function useSharedSkillCreateForm(): SharedSkillCreateFormView {
  const skills: ConnectedSkillsView = useConnectedSkills();
  const changing: ChangeSharedSkill = useChangeSharedSkill();
  // 그룹을 고르기 전에는 null 이다. 그때는 첫 그룹을 고른 것으로 본다
  const [pickedGroup, setPickedGroup] = useState<string | null>(null);
  const [name, setName] = useState<string>("");
  const [description, setDescription] = useState<string>("");
  const [problem, setProblem] = useState<string | null>(null);

  if (skills.status !== "success") {
    return skills;
  }
  if (!skills.connected.canWrite) {
    return { status: "readonly" };
  }
  const found: readonly string[] = [...new Set(skills.connected.skills.map((skill: SharedSkill): string => skill.group))];
  const groups: readonly string[] = found.length === 0 ? [DEFAULT_GROUP] : found;
  const group: string = pickedGroup ?? groups[0];

  const submit: () => void = (): void => {
    const nameProblem: string | null = checkNewSkillName(name, skills.connected.skills.map((skill: SharedSkill): string => skill.name));
    setProblem(nameProblem);
    if (nameProblem !== null) {
      return;
    }
    const folder: string = `skills/${group}/${name}`;
    changing.open({
      repo: skills.connected.repo,
      action: SkillAction.CREATE,
      group: group,
      name: name,
      files: [
        { path: `${folder}/SKILL.md`, text: skillTemplate(name, description.trim()) },
        { path: `${folder}/PURPOSE.md`, text: purposeTemplate(name) },
      ],
    });
  };

  return {
    status: "success",
    groups: groups,
    group: group,
    name: name,
    description: description,
    changeGroup: setPickedGroup,
    changeName: setName,
    changeDescription: setDescription,
    problem: problem,
    state: changing.state,
    submit: submit,
  };
}
