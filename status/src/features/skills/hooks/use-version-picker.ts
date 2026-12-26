import type { UseQueryResult } from "@tanstack/react-query";
import { useState } from "react";

import type { SkillsVersions } from "@/features/skills/types/skills-versions";
import { useGetSkillsVersions } from "@/features/skills/hooks/use-get-skills-versions";
import { checkSkillsRef } from "@/features/skills/utils/shared-skills";
import { versionChoicesOf } from "@/features/skills/utils/skill-source";
import type { VersionChoice } from "@/features/skills/types/version-choice";
import { VersionKind } from "@/features/skills/types/version-kind";

/** 버전 보기 하나와 지금 고른 것인지입니다. */
export interface VersionOption {
  readonly choice: VersionChoice;
  readonly isChecked: boolean;
}

/** 목록에서 읽은 브랜치나 태그 묶음입니다. */
export interface VersionOptionGroup {
  readonly kind: VersionKind.BRANCH | VersionKind.TAG;
  readonly options: readonly VersionOption[];
}

export interface VersionPickerView {
  // 다른 버전 목록을 읽은 상태. 읽지 못해도 이름을 직접 적어 고를 수 있다
  readonly listStatus: "pending" | "error" | "success";
  // 늘 보이는 보기: 기본 브랜치와, 목록에 없는 지금 값(커밋이나 직접 적은 이름)
  readonly mainOptions: readonly VersionOption[];
  // 접어 둔 보기: 다른 브랜치와 태그. 보기가 없는 묶음은 뺀다
  readonly otherGroups: readonly VersionOptionGroup[];
  readonly otherCount: number;
  readonly isOtherChecked: boolean;
  // 엔진이 받지 못하는 이름이라 뺀 수
  readonly unusableCount: number;
  readonly typed: string;
  readonly changeTyped: (typed: string) => void;
  readonly applyTyped: () => void;
  readonly problem: string | null;
}

const LISTED_KINDS: readonly (VersionKind.BRANCH | VersionKind.TAG)[] = [VersionKind.BRANCH, VersionKind.TAG];

/**
 * 스킬 저장소의 버전 보기를 만듭니다.
 *
 * @param saved - 설정 파일에 지금 적힌 값. 목록에 없어도 그대로 둘 수 있게 보여 줍니다.
 * @param value - 지금 고른 값. 빈 글자는 기본 브랜치입니다.
 */
export function useVersionPicker(repo: string, defaultBranch: string, saved: string, value: string, onChange: (value: string) => void): VersionPickerView {
  const [typed, setTyped] = useState<string>("");
  const [problem, setProblem] = useState<string | null>(null);
  const versionsQuery: UseQueryResult<SkillsVersions, Error> = useGetSkillsVersions(repo);
  // 목록은 보조 조회다. 못 읽어도 기본 브랜치와 지금 값은 고를 수 있다
  const branches: readonly string[] = versionsQuery.data?.branches ?? [];
  const tags: readonly string[] = versionsQuery.data?.tags ?? [];
  const choices: VersionChoice[] = versionChoicesOf({ defaultBranch: defaultBranch, branches: branches, tags: tags, keep: [saved, value] });
  const isFollowingDefault: boolean = value === "" || value === defaultBranch;

  function optionOf(choice: VersionChoice): VersionOption {
    return { choice: choice, isChecked: choice.kind === VersionKind.DEFAULT ? isFollowingDefault : choice.value === value };
  }

  function isListed(choice: VersionChoice): boolean {
    return choice.kind === VersionKind.BRANCH || choice.kind === VersionKind.TAG;
  }

  function applyTyped(): void {
    const isBad: boolean = typed.trim() === "" || checkSkillsRef(typed.trim()) !== null;
    setProblem(isBad ? "영문, 숫자, . _ / - 로 된 이름이나 커밋 번호(40자)를 적어 주세요." : null);
    if (!isBad) {
      onChange(typed.trim());
      setTyped("");
    }
  }

  const others: VersionOption[] = choices.filter(isListed).map(optionOf);
  const otherGroups: VersionOptionGroup[] = LISTED_KINDS
    .map((kind: VersionKind.BRANCH | VersionKind.TAG): VersionOptionGroup => ({
      kind: kind,
      options: others.filter((option: VersionOption): boolean => option.choice.kind === kind),
    }))
    .filter((group: VersionOptionGroup): boolean => group.options.length > 0);

  let listStatus: "pending" | "error" | "success" = "success";
  if (versionsQuery.isPending) {
    listStatus = "pending";
  } else if (versionsQuery.isError) {
    listStatus = "error";
  }

  return {
    listStatus: listStatus,
    mainOptions: choices.filter((choice: VersionChoice): boolean => !isListed(choice)).map(optionOf),
    otherGroups: otherGroups,
    otherCount: others.length,
    isOtherChecked: others.some((option: VersionOption): boolean => option.isChecked),
    unusableCount: [...branches, ...tags].filter((name: string): boolean => checkSkillsRef(name) !== null).length,
    typed: typed,
    changeTyped: setTyped,
    applyTyped: applyTyped,
    problem: problem,
  };
}
