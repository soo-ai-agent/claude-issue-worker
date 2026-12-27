import { useState } from "react";
import { useChangeSharedSkill } from "@/features/skills/hooks/use-change-shared-skill";
import { useConnectedSkills } from "@/features/skills/hooks/use-connected-skills";
import type { SkillsUnavailableView } from "@/features/skills/types/skills-unavailable-view";
import type { SkillPullState } from "@/features/skills/types/skill-pull-state";
import { checkNewSkillName } from "@/features/skills/utils/shared-skills";
import { makeCreateChange } from "@/features/skills/utils/skill-settings";

const DEFAULT_GROUP = "common";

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
  const skills = useConnectedSkills();
  const changing = useChangeSharedSkill();
  const [pickedGroup, setPickedGroup] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  if (skills.status !== "success") {
    return skills;
  }
  if (!skills.connected.canWrite) {
    return { status: "readonly" };
  }
  const names = skills.connected.skills.map((skill) => skill.name);
  const found: readonly string[] = [...new Set(skills.connected.skills.map((skill) => skill.group))];
  const groups: readonly string[] = found.length === 0 ? [DEFAULT_GROUP] : found;
  const group = pickedGroup ?? groups[0];

  const submit: () => void = () => {
    const nameProblem = checkNewSkillName(name, names);
    setProblem(nameProblem);
    if (nameProblem === null) {
      changing.openPull(makeCreateChange(skills.connected.repo, group, name, description.trim()));
    }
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
