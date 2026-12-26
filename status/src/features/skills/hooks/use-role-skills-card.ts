import type { UseMutationResult } from "@tanstack/react-query";
import { useState } from "react";

import { useChangeSettings } from "@/features/skills/hooks/use-change-settings";
import { splitNames, makeRoleSelections } from "@/features/skills/utils/shared-skills";
import type { RoleSelection } from "@/features/skills/types/role-selection";
import type { SkillRow } from "@/features/skills/types/skill-row";
import { makeChangedRoleSettings } from "@/features/skills/utils/skill-settings";

export interface RoleSkillsCardView {
  readonly roles: readonly RoleSelection[];
  readonly changedCount: number;
  readonly toggle: (setting: string, skill: string, isOn: boolean) => void;
  readonly reset: () => void;
  readonly submit: () => void;
  readonly isSaving: boolean;
  readonly isSaved: boolean;
  readonly saveError: Error | null;
}

export function useRoleSkillsCard(skills: readonly SkillRow[], values: Readonly<Record<string, string>>): RoleSkillsCardView {
  const [edited, setEdited] = useState<Record<string, string[]>>({});
  const save: UseMutationResult<void, Error, Readonly<Record<string, string>>> = useChangeSettings();
  const changedSettings: Record<string, string> = makeChangedRoleSettings(edited, values);

  function toggle(setting: string, skill: string, isOn: boolean): void {
    const names: string[] = (edited[setting] ?? splitNames(values[setting])).filter((name: string): boolean => name !== skill);
    setEdited({ ...edited, [setting]: isOn ? [...names, skill] : names });
  }

  function reset(): void {
    setEdited({});
  }

  function submit(): void {
    save.mutate(changedSettings, { onSuccess: reset });
  }

  return {
    roles: makeRoleSelections(edited, values, skills),
    changedCount: Object.keys(changedSettings).length,
    toggle: toggle,
    reset: reset,
    submit: submit,
    isSaving: save.isPending,
    isSaved: save.isSuccess,
    saveError: save.error,
  };
}
