import { useState } from "react";

import type { SharedSkill } from "@/features/skills/types/shared-skill";
import { type ChangeSharedSkill, useChangeSharedSkill } from "@/features/skills/hooks/use-change-shared-skill";
import { useConnectedSkills } from "@/features/skills/hooks/use-connected-skills";
import type { ConnectedSkillsView } from "@/features/skills/types/connected-skills-view";
import type { SkillsUnavailableView } from "@/features/skills/types/skills-unavailable-view";
import type { SkillPullState } from "@/features/skills/types/skill-pull-state";
import { checkNewSkillName, makePurposeTemplate, makeSkillTemplate } from "@/features/skills/utils/shared-skills";
import { SkillAction } from "@/features/skills/types/skill-action";

const DEFAULT_GROUP: string = "common";

export interface SharedSkillCreateFormData {
  readonly status: "success";
  readonly groups: readonly string[];
  readonly group: string;
  readonly name: string;
  readonly description: string;
  readonly changeGroup: (group: string) => void;
  readonly changeName: (name: string) => void;
  readonly changeDescription: (description: string) => void;
  readonly problem: string | null;
  readonly state: SkillPullState;
  readonly submit: () => void;
}

export type SharedSkillCreateFormView =
  | SkillsUnavailableView
  | { readonly status: "readonly" }
  | SharedSkillCreateFormData;

export function useSharedSkillCreateForm(): SharedSkillCreateFormView {
  const skills: ConnectedSkillsView = useConnectedSkills();
  const changing: ChangeSharedSkill = useChangeSharedSkill();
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
    changing.openPull({
      repo: skills.connected.repo,
      action: SkillAction.CREATE,
      group: group,
      name: name,
      files: [
        { path: `${folder}/SKILL.md`, text: makeSkillTemplate(name, description.trim()) },
        { path: `${folder}/PURPOSE.md`, text: makePurposeTemplate(name) },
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
