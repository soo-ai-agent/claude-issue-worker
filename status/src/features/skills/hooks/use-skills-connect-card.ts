import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import { type RefObject, useRef, useState } from "react";

import type { SkillsRepository } from "@/features/skills/types/skills-repository";
import { useGetSkillEntries } from "@/features/skills/hooks/use-get-skill-entries";
import { useGetSkillsRepository } from "@/features/skills/hooks/use-get-skills-repository";
import type { ConnectCheck } from "@/features/skills/types/connect-check";
import { splitNames } from "@/features/skills/utils/shared-skills";
import { type SharedSkillEntry } from "@/features/skills/types/shared-skill-entry";
import { makeConnectionSettings } from "@/features/skills/utils/skill-settings";
import { isSameConnection } from "@/features/skills/utils/skill-source";

export interface SkillsConnectCardView {
  readonly savedRepo: string;
  readonly savedRef: string;
  readonly repo: string;
  readonly gitRef: string;
  readonly groups: readonly string[];
  readonly isOff: boolean;
  readonly isFinding: boolean;
  readonly findButtonRef: RefObject<HTMLButtonElement | null>;
  readonly toggleFinder: () => void;
  readonly closeFinder: () => void;
  readonly pick: (repo: string) => void;
  readonly changeRef: (ref: string) => void;
  readonly changeGroups: (groups: string[]) => void;
  readonly check: ConnectCheck;
  readonly hint: string | null;
  readonly isHintUnsaved: boolean;
  readonly canSave: boolean;
  readonly saveError: Error | null;
  readonly submit: () => void;
  readonly saveCreated: () => void;
}

function getConnectCheck(isOff: boolean, repositoryQuery: UseQueryResult<SkillsRepository | null, Error>, entriesQuery: UseQueryResult<readonly SharedSkillEntry[], Error>): ConnectCheck {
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

export function useSkillsConnectCard(values: Readonly<Record<string, string>>, save: UseMutationResult<void, Error, Readonly<Record<string, string>>>): SkillsConnectCardView {
  const savedRepo: string = values.CLAUDE_SKILLS_REPO ?? "";
  const savedRef: string = values.CLAUDE_SKILLS_REF ?? "";
  const savedGroups: string[] = splitNames(values.CLAUDE_SKILLS_GROUPS);
  const [repo, setRepo] = useState<string>(savedRepo);
  const [gitRef, setGitRef] = useState<string>(savedRef);
  const [groups, setGroups] = useState<string[]>(savedGroups);
  const [isFinding, setIsFinding] = useState<boolean>(false);
  const findButtonRef: RefObject<HTMLButtonElement | null> = useRef<HTMLButtonElement>(null);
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
    findButtonRef.current?.focus();
  }

  function pick(picked: string): void {
    if (picked !== repo) {
      setGitRef(picked === savedRepo ? savedRef : "");
      setGroups(picked === savedRepo ? savedGroups : []);
    }
    setRepo(picked);
    closeFinder();
  }

  function submit(): void {
    save.mutate(makeConnectionSettings(repo, gitRef, groups));
  }

  function saveCreated(): void {
    save.mutate(makeConnectionSettings(repo, "", []));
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
    check: getConnectCheck(isOff, repositoryQuery, entriesQuery),
    hint: hint,
    isHintUnsaved: isChanged && !save.isPending,
    canSave: !save.isPending && isChanged && isReadable,
    saveError: save.error,
    submit: submit,
    saveCreated: saveCreated,
  };
}
