import type { UseQueryResult } from "@tanstack/react-query";
import { useState } from "react";

import type { SkillsVersions } from "@/features/skills/types/skills-versions";
import { useGetSkillsVersions } from "@/features/skills/hooks/use-get-skills-versions";
import { checkSkillsRef } from "@/features/skills/utils/shared-skills";
import { makeVersionChoices } from "@/features/skills/utils/skill-source";
import type { VersionChoice } from "@/features/skills/types/version-choice";
import { VersionKind } from "@/features/skills/types/version-kind";

export interface VersionOption {
  choice: VersionChoice;
  isChecked: boolean;
}

export interface VersionOptionGroup {
  kind: VersionKind.BRANCH | VersionKind.TAG;
  options: VersionOption[];
}

type VersionListStatus = "pending" | "error" | "success";

export interface VersionPickerView {
  listStatus: VersionListStatus;
  mainOptions: VersionOption[];
  otherGroups: VersionOptionGroup[];
  otherCount: number;
  isOtherChecked: boolean;
  unusableCount: number;
  typed: string;
  changeTyped: (typed: string) => void;
  applyTyped: () => void;
  problem: string | null;
}

const LISTED_KINDS: (VersionKind.BRANCH | VersionKind.TAG)[] = [
  VersionKind.BRANCH,
  VersionKind.TAG,
];

function isListed(choice: VersionChoice): boolean {
  return choice.kind === VersionKind.BRANCH || choice.kind === VersionKind.TAG;
}

function groupByKind(options: VersionOption[]): VersionOptionGroup[] {
  return LISTED_KINDS.map((kind): VersionOptionGroup => ({
    kind,
    options: options.filter((option) => option.choice.kind === kind),
  })).filter((group) => group.options.length > 0);
}

function getListStatus(versionsQuery: UseQueryResult<SkillsVersions, Error>): VersionListStatus {
  if (versionsQuery.isPending) {
    return "pending";
  }
  return versionsQuery.isError ? "error" : "success";
}

export function useVersionPicker(
  repo: string,
  defaultBranch: string,
  saved: string,
  value: string,
  onChange: (value: string) => void,
): VersionPickerView {
  const [typed, setTyped] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const versionsQuery = useGetSkillsVersions(repo);
  const branches: string[] = versionsQuery.data?.branches ?? [];
  const tags: string[] = versionsQuery.data?.tags ?? [];
  const choices = makeVersionChoices({ defaultBranch, branches, tags, keep: [saved, value] });
  const isFollowingDefault = value === "" || value === defaultBranch;

  function makeOption(choice: VersionChoice): VersionOption {
    return {
      choice,
      isChecked: choice.kind === VersionKind.DEFAULT ? isFollowingDefault : choice.value === value,
    };
  }

  function applyTyped() {
    const name = typed.trim();
    if (name === "" || checkSkillsRef(name) !== null) {
      setProblem("영문, 숫자, . _ / - 로 된 이름이나 커밋 번호(40자)를 적어 주세요.");
      return;
    }
    setProblem(null);
    onChange(name);
    setTyped("");
  }

  const others = choices.filter(isListed).map(makeOption);
  return {
    listStatus: getListStatus(versionsQuery),
    mainOptions: choices.filter((choice) => !isListed(choice)).map(makeOption),
    otherGroups: groupByKind(others),
    otherCount: others.length,
    isOtherChecked: others.some((option) => option.isChecked),
    unusableCount: [...branches, ...tags].filter((name) => checkSkillsRef(name) !== null).length,
    typed,
    changeTyped: setTyped,
    applyTyped,
    problem,
  };
}
