import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import { type RefObject, useRef, useState } from "react";

import type { SkillsRepository } from "@/features/skills/types/skills-repository";
import { useGetSkillEntries } from "@/features/skills/hooks/use-get-skill-entries";
import { useGetSkillsRepository } from "@/features/skills/hooks/use-get-skills-repository";
import type { ConnectCheck } from "@/features/skills/types/connect-check";
import { namesOf } from "@/features/skills/utils/shared-skills";
import { type SharedSkillEntry } from "@/features/skills/types/shared-skill-entry";
import { skillsConnectionSettings } from "@/features/skills/utils/skill-settings";
import { isSameConnection } from "@/features/skills/utils/skill-source";

export interface SkillsConnectCardView {
  // 설정 파일에 저장된 저장소. 없으면 빈 글자
  readonly savedRepo: string;
  // 고른 저장소가 저장된 것과 같을 때만 저장된 버전. 다른 저장소를 골랐으면 빈 글자
  readonly savedRef: string;
  readonly repo: string;
  readonly gitRef: string;
  readonly groups: readonly string[];
  // 고른 저장소가 없다(공유 스킬을 끈다)
  readonly isOff: boolean;
  readonly isFinding: boolean;
  // 찾기 상자를 여닫는 버튼. 상자가 닫히면 이 버튼으로 포커스를 돌려준다
  readonly findButtonRef: RefObject<HTMLButtonElement | null>;
  readonly toggleFinder: () => void;
  readonly closeFinder: () => void;
  readonly pick: (repo: string) => void;
  readonly changeRef: (ref: string) => void;
  readonly changeGroups: (groups: string[]) => void;
  readonly check: ConnectCheck;
  // 저장 버튼 옆에 적을 글. 없으면 null
  readonly hint: string | null;
  // 저장하지 않은 것이 있어 hint 를 눈에 띄게 할지
  readonly isHintUnsaved: boolean;
  readonly canSave: boolean;
  readonly saveError: Error | null;
  readonly submit: () => void;
  // 새로 만든 저장소를 버전과 그룹 없이 설정에 저장한다
  readonly saveCreated: () => void;
}

function checkOf(isOff: boolean, repositoryQuery: UseQueryResult<SkillsRepository | null, Error>, entriesQuery: UseQueryResult<readonly SharedSkillEntry[], Error>): ConnectCheck {
  if (isOff || repositoryQuery.isLoadingError) {
    return { kind: "none" };
  }
  if (repositoryQuery.isPending) {
    return { kind: "checking" };
  }
  if (repositoryQuery.data === null) {
    return { kind: "unreadable" };
  }
  if (repositoryQuery.data.headSha === "") {
    return { kind: "empty" };
  }
  if (entriesQuery.isPending) {
    return { kind: "searching" };
  }
  if (entriesQuery.data === undefined) {
    return { kind: "none" };
  }
  if (entriesQuery.data.length === 0) {
    return { kind: "noSkills" };
  }
  return {
    kind: "found",
    skillCount: entriesQuery.data.length,
    groupCount: new Set(entriesQuery.data.map((entry: SharedSkillEntry): string => entry.group)).size,
  };
}

/**
 * 공유 스킬 저장소를 고르고, 버전과 그룹을 골라 설정에 저장하는 카드가 쓸 값입니다.
 *
 * @param save - 설정을 저장하는 변경. 저장하면 카드가 새로 그려지므로, 저장 결과가 남게 부모가 들고 내려 줍니다.
 */
export function useSkillsConnectCard(values: Readonly<Record<string, string>>, save: UseMutationResult<void, Error, Readonly<Record<string, string>>>): SkillsConnectCardView {
  const savedRepo: string = values.CLAUDE_SKILLS_REPO ?? "";
  const savedRef: string = values.CLAUDE_SKILLS_REF ?? "";
  const savedGroups: string[] = namesOf(values.CLAUDE_SKILLS_GROUPS);
  // 고른 저장소는 고르는 즉시 읽어 확인한다. 읽힌 저장소만 저장한다.
  // 저장된 값을 처음 값으로 쓴다. 저장한 뒤에는 부모가 key 를 바꿔 이 카드를 새로 그린다
  const [repo, setRepo] = useState<string>(savedRepo);
  const [gitRef, setGitRef] = useState<string>(savedRef);
  const [groups, setGroups] = useState<string[]>(savedGroups);
  const [isFinding, setIsFinding] = useState<boolean>(false);
  const findButtonRef: RefObject<HTMLButtonElement | null> = useRef<HTMLButtonElement>(null);
  // 저장소 확인(SkillsRepositoryCheck), 그룹 고르기(SkillsGroupPicker)와 같은 조회 옵션이라 한 번만 읽는다
  const repositoryQuery: UseQueryResult<SkillsRepository | null, Error> = useGetSkillsRepository(repo);
  const found: SkillsRepository | null = repositoryQuery.data ?? null;
  const readRef: string = found === null || found.headSha === "" || gitRef !== "" ? gitRef : found.repository.default_branch;
  const entriesQuery: UseQueryResult<readonly SharedSkillEntry[], Error> = useGetSkillEntries(found === null || found.headSha === "" ? "" : repo, readRef);
  const isOff: boolean = repo === "";
  const isChanged: boolean = !isSameConnection({ repo: savedRepo, ref: savedRef, groups: savedGroups }, { repo: repo, ref: gitRef, groups: groups });
  const isReadable: boolean = isOff || found !== null;
  const hasNoSkills: boolean = entriesQuery.data?.length === 0;

  function toggleFinder(): void {
    setIsFinding(!isFinding);
  }

  function closeFinder(): void {
    setIsFinding(false);
    // 찾기 상자가 사라져도 키보드 자리를 잃지 않게 연 버튼으로 돌려준다
    findButtonRef.current?.focus();
  }

  function pick(picked: string): void {
    if (picked !== repo) {
      // 다른 저장소의 버전과 그룹은 맞지 않으니 처음부터 고른다
      setGitRef(picked === savedRepo ? savedRef : "");
      setGroups(picked === savedRepo ? savedGroups : []);
    }
    setRepo(picked);
    closeFinder();
  }

  function submit(): void {
    save.mutate(skillsConnectionSettings(repo, gitRef, groups));
  }

  function saveCreated(): void {
    save.mutate(skillsConnectionSettings(repo, "", []));
  }

  let hint: string | null;
  if (save.isPending) {
    hint = "저장하는 중이에요.";
  } else if (!isChanged) {
    if (save.isSuccess) {
      hint = "설정 파일(.github/claude.yml)에 저장했어요. 다음 실행부터 적용돼요.";
    } else {
      hint = savedRepo === "" ? null : "바뀐 것이 없어요.";
    }
  } else if (isOff) {
    hint = "저장하면 공유 스킬을 꺼요.";
  } else if (!isReadable) {
    hint = "저장소를 읽을 수 있어야 저장할 수 있어요.";
  } else if (hasNoSkills) {
    hint = "스킬이 없는 저장소지만 저장할 수 있어요.";
  } else {
    hint = "바뀐 것이 있어요 · 저장해야 적용돼요";
  }

  return {
    savedRepo: savedRepo,
    savedRef: repo === savedRepo ? savedRef : "",
    repo: repo,
    gitRef: gitRef,
    groups: groups,
    isOff: isOff,
    isFinding: isFinding,
    findButtonRef: findButtonRef,
    toggleFinder: toggleFinder,
    closeFinder: closeFinder,
    pick: pick,
    changeRef: setGitRef,
    changeGroups: setGroups,
    check: checkOf(isOff, repositoryQuery, entriesQuery),
    hint: hint,
    isHintUnsaved: isChanged && !save.isPending,
    canSave: !save.isPending && isChanged && isReadable,
    saveError: save.error,
    submit: submit,
    saveCreated: saveCreated,
  };
}
