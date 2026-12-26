import type { UseQueryResult } from "@tanstack/react-query";
import { useState } from "react";

import type { SkillsVersions } from "@/features/skills/types/skills-versions";
import { useGetSkillsVersions } from "@/features/skills/hooks/use-get-skills-versions";
import { checkSkillsRef } from "@/features/skills/utils/shared-skills";
import { makeVersionChoices } from "@/features/skills/utils/skill-source";
import type { VersionChoice } from "@/features/skills/types/version-choice";
import { VersionKind } from "@/features/skills/types/version-kind";

export interface VersionOption {
  readonly choice: VersionChoice;
  readonly isChecked: boolean;
}

export interface VersionOptionGroup {
  readonly kind: VersionKind.BRANCH | VersionKind.TAG;
  readonly options: readonly VersionOption[];
}

type VersionListStatus = "pending" | "error" | "success";

export interface VersionPickerView {
  readonly listStatus: VersionListStatus;
  readonly mainOptions: readonly VersionOption[];
  readonly otherGroups: readonly VersionOptionGroup[];
  readonly otherCount: number;
  readonly isOtherChecked: boolean;
  readonly unusableCount: number;
  readonly typed: string;
  readonly changeTyped: (typed: string) => void;
  readonly applyTyped: () => void;
  readonly problem: string | null;
}

const LISTED_KINDS: readonly (VersionKind.BRANCH | VersionKind.TAG)[] = [VersionKind.BRANCH, VersionKind.TAG];

function isListed(choice: VersionChoice): boolean {
  return choice.kind === VersionKind.BRANCH || choice.kind === VersionKind.TAG;
}

function groupByKind(options: readonly VersionOption[]): VersionOptionGroup[] {
  return LISTED_KINDS
    .map((kind: VersionKind.BRANCH | VersionKind.TAG): VersionOptionGroup => ({
      kind: kind,
      options: options.filter((option: VersionOption): boolean => option.choice.kind === kind),
    }))
    .filter((group: VersionOptionGroup): boolean => group.options.length > 0);
}

function getListStatus(versionsQuery: UseQueryResult<SkillsVersions, Error>): VersionListStatus {
  if (versionsQuery.isPending) {
    return "pending";
  }
  return versionsQuery.isError ? "error" : "success";
}

export function useVersionPicker(repo: string, defaultBranch: string, saved: string, value: string, onChange: (value: string) => void): VersionPickerView {
  const [typed, setTyped] = useState<string>("");
  const [problem, setProblem] = useState<string | null>(null);
  const versionsQuery: UseQueryResult<SkillsVersions, Error> = useGetSkillsVersions(repo);
  const branches: readonly string[] = versionsQuery.data?.branches ?? [];
  const tags: readonly string[] = versionsQuery.data?.tags ?? [];
  const choices: VersionChoice[] = makeVersionChoices({ defaultBranch: defaultBranch, branches: branches, tags: tags, keep: [saved, value] });
  const isFollowingDefault: boolean = value === "" || value === defaultBranch;

  function makeOption(choice: VersionChoice): VersionOption {
    return { choice: choice, isChecked: choice.kind === VersionKind.DEFAULT ? isFollowingDefault : choice.value === value };
  }

  function applyTyped(): void {
    const name: string = typed.trim();
    if (name === "" || checkSkillsRef(name) !== null) {
      setProblem("영문, 숫자, . _ / - 로 된 이름이나 커밋 번호(40자)를 적어 주세요.");
      return;
    }
    setProblem(null);
    onChange(name);
    setTyped("");
  }

  const others: VersionOption[] = choices.filter(isListed).map(makeOption);
  return {
    listStatus: getListStatus(versionsQuery),
    mainOptions: choices.filter((choice: VersionChoice): boolean => !isListed(choice)).map(makeOption),
    otherGroups: groupByKind(others),
    otherCount: others.length,
    isOtherChecked: others.some((option: VersionOption): boolean => option.isChecked),
    unusableCount: [...branches, ...tags].filter((name: string): boolean => checkSkillsRef(name) !== null).length,
    typed: typed,
    changeTyped: setTyped,
    applyTyped: applyTyped,
    problem: problem,
  };
}
