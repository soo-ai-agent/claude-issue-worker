import { skillEntriesOptions } from "@/features/skills/api/shared-skills";
import { useQuery } from "@tanstack/react-query";

export interface GroupOption {
  name: string;
  isSelected: boolean;
  isFound: boolean;
}

export type SkillsGroupPickerView =
  | { status: "hidden" }
  | { status: "error"; error: Error }
  | { status: "success"; options: GroupOption[]; toggle: (group: string, isOn: boolean) => void };

export function useSkillsGroupPicker(
  repo: string,
  gitRef: string,
  selected: string[],
  onChange: (groups: string[]) => void,
): SkillsGroupPickerView {
  const entriesQuery = useQuery(skillEntriesOptions(repo, gitRef));

  function toggle(group: string, isOn: boolean) {
    onChange(isOn ? [...selected, group] : selected.filter((name) => name !== group));
  }

  if (entriesQuery.isPending) {
    return { status: "hidden" };
  }
  if (entriesQuery.isLoadingError) {
    return { status: "error", error: entriesQuery.error };
  }
  const found: string[] = [...new Set(entriesQuery.data.map((entry) => entry.group))];
  // 엔진은 이 버전에 없는 그룹이 적혀 있으면 멈추므로, 없는 그룹도 보여 줘 뺄 수 있게 한다
  const names: string[] = [...new Set([...found, ...selected])];
  if (names.length === 0) {
    return { status: "hidden" };
  }
  return {
    status: "success",
    options: names.map((name): GroupOption => ({
      name,
      isSelected: selected.includes(name),
      isFound: found.includes(name),
    })),
    toggle,
  };
}
