import { useGetSkillEntries } from "@/features/skills/hooks/use-get-skill-entries";

export interface GroupOption {
  readonly name: string;
  readonly isSelected: boolean;
  readonly isFound: boolean;
}

export type SkillsGroupPickerView =
  | { readonly status: "hidden" }
  | { readonly status: "error"; readonly error: Error }
  | { readonly status: "success"; readonly options: readonly GroupOption[]; readonly toggle: (group: string, isOn: boolean) => void };

export function useSkillsGroupPicker(repo: string, gitRef: string, selected: readonly string[], onChange: (groups: string[]) => void): SkillsGroupPickerView {
  const entriesQuery = useGetSkillEntries(repo, gitRef);

  function toggle(group: string, isOn: boolean) {
    onChange(isOn ? [...selected, group] : selected.filter((name) => name !== group));
  }

  if (entriesQuery.isPending) {
    return { status: "hidden" };
  }
  if (entriesQuery.isLoadingError) {
    return { status: "error", error: entriesQuery.error };
  }
  const found: readonly string[] = [...new Set(entriesQuery.data.map((entry) => entry.group))];
  // 엔진은 이 버전에 없는 그룹이 적혀 있으면 멈추므로, 없는 그룹도 보여 줘 뺄 수 있게 한다
  const names: readonly string[] = [...new Set([...found, ...selected])];
  if (names.length === 0) {
    return { status: "hidden" };
  }
  return {
    status: "success",
    options: names.map((name): GroupOption => ({ name: name, isSelected: selected.includes(name), isFound: found.includes(name) })),
    toggle: toggle,
  };
}
