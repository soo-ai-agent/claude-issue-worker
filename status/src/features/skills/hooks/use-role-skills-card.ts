import type { UseMutationResult } from "@tanstack/react-query";
import { useState } from "react";

import { useChangeSettings } from "@/features/skills/hooks/use-change-settings";
import { namesOf, roleSelectionsOf } from "@/features/skills/utils/shared-skills";
import type { RoleSelection } from "@/features/skills/types/role-selection";
import type { SkillRow } from "@/features/skills/types/skill-row";
import { roleSkillSettings } from "@/features/skills/utils/skill-settings";

export interface RoleSkillsCardView {
  readonly roles: readonly RoleSelection[];
  // 저장된 값과 달라진 역할의 수
  readonly changedCount: number;
  readonly toggle: (setting: string, skill: string, isOn: boolean) => void;
  readonly reset: () => void;
  readonly submit: () => void;
  readonly isSaving: boolean;
  readonly isSaved: boolean;
  readonly saveError: Error | null;
}

/** 역할마다 늘 싣는 스킬을 고르고 설정에 저장하는 카드가 쓸 값입니다. */
export function useRoleSkillsCard(skills: readonly SkillRow[], values: Readonly<Record<string, string>>): RoleSkillsCardView {
  const [edited, setEdited] = useState<Record<string, string[]>>({});
  const save: UseMutationResult<void, Error, Readonly<Record<string, string>>> = useChangeSettings();
  // 손댄 역할이 아니라 저장된 값과 달라진 역할만 센다. 체크했다가 다시 풀면 바뀐 것이 없다
  const changed: Record<string, string> = roleSkillSettings(edited, values);

  function toggle(setting: string, skill: string, isOn: boolean): void {
    const names: string[] = (edited[setting] ?? namesOf(values[setting])).filter((name: string): boolean => name !== skill);
    setEdited({ ...edited, [setting]: isOn ? [...names, skill] : names });
  }

  function reset(): void {
    setEdited({});
  }

  function submit(): void {
    save.mutate(changed, { onSuccess: reset });
  }

  return {
    roles: roleSelectionsOf(edited, values, skills),
    changedCount: Object.keys(changed).length,
    toggle: toggle,
    reset: reset,
    submit: submit,
    isSaving: save.isPending,
    isSaved: save.isSuccess,
    saveError: save.error,
  };
}
