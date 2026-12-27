import { useState } from "react";

import { useChangeSettings } from "@/features/skills/hooks/use-change-settings";
import { splitNames, makeRoleSelections } from "@/features/skills/utils/shared-skills";
import type { RoleSelection } from "@/features/skills/types/role-selection";
import type { SkillRow } from "@/features/skills/types/skill-row";
import { makeChangedRoleSettings } from "@/features/skills/utils/skill-settings";

export interface RoleSkillsCardView {
  roles: RoleSelection[];
  changedCount: number;
  toggle: (setting: string, skill: string, isOn: boolean) => void;
  reset: () => void;
  submit: () => void;
  isSaving: boolean;
  isSaved: boolean;
  saveError: Error | null;
}

export function useRoleSkillsCard(
  skills: SkillRow[],
  values: Record<string, string>,
): RoleSkillsCardView {
  const [edited, setEdited] = useState<Record<string, string[]>>({});
  const save = useChangeSettings();
  const changedSettings = makeChangedRoleSettings(edited, values);

  function toggle(setting: string, skill: string, isOn: boolean) {
    const names = (edited[setting] ?? splitNames(values[setting])).filter((name) => name !== skill);
    setEdited({ ...edited, [setting]: isOn ? [...names, skill] : names });
  }

  function reset() {
    setEdited({});
  }

  function submit() {
    save.mutate(changedSettings, { onSuccess: reset });
  }

  return {
    roles: makeRoleSelections(edited, values, skills),
    changedCount: Object.keys(changedSettings).length,
    toggle,
    reset,
    submit,
    isSaving: save.isPending,
    isSaved: save.isSuccess,
    saveError: save.error,
  };
}
