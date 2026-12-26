import type { UseQueryResult } from "@tanstack/react-query";

import { useGetSkillEntries } from "@/features/skills/hooks/use-get-skill-entries";
import type { SharedSkillEntry } from "@/features/skills/types/shared-skill-entry";

/** 고를 수 있는 그룹 하나입니다. */
export interface GroupOption {
  readonly name: string;
  readonly isSelected: boolean;
  // 이 버전에 있는 그룹인지. 파일에 적혔지만 없는 그룹은 false 다
  readonly isFound: boolean;
}

export type SkillsGroupPickerView =
  // 읽는 중이거나 고를 그룹이 없다. 읽는 중과 찾은 수는 카드의 알림 자리가 알린다
  | { readonly status: "hidden" }
  | { readonly status: "error"; readonly error: Error }
  | { readonly status: "success"; readonly options: readonly GroupOption[]; readonly toggle: (group: string, isOn: boolean) => void };

/** 스킬 저장소의 그 버전에 있는 그룹과 지금 고른 그룹을 합쳐 보기로 만듭니다. */
export function useSkillsGroupPicker(repo: string, gitRef: string, selected: readonly string[], onChange: (groups: string[]) => void): SkillsGroupPickerView {
  const entriesQuery: UseQueryResult<readonly SharedSkillEntry[], Error> = useGetSkillEntries(repo, gitRef);

  function toggle(group: string, isOn: boolean): void {
    onChange(isOn ? [...selected, group] : selected.filter((name: string): boolean => name !== group));
  }

  if (entriesQuery.isPending) {
    return { status: "hidden" };
  }
  if (entriesQuery.isLoadingError) {
    return { status: "error", error: entriesQuery.error };
  }
  const found: readonly string[] = [...new Set(entriesQuery.data.map((entry: SharedSkillEntry): string => entry.group))];
  // 파일에 적혔지만 이 버전에 없는 그룹도 보여 줘, 모르고 빠지지 않게 한다. 엔진은 없는 그룹이 적히면 실행을 멈춘다
  const names: readonly string[] = [...new Set([...found, ...selected])];
  if (names.length === 0) {
    return { status: "hidden" };
  }
  return {
    status: "success",
    options: names.map((name: string): GroupOption => ({ name: name, isSelected: selected.includes(name), isFound: found.includes(name) })),
    toggle: toggle,
  };
}
