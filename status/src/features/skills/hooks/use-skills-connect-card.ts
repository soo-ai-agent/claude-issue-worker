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
  savedRepo: string;
  savedRef: string;
  repo: string;
  gitRef: string;
  groups: string[];
  isOff: boolean;
  isFinding: boolean;
  findButtonRef: RefObject<HTMLButtonElement | null>;
  toggleFinder: () => void;
  closeFinder: () => void;
  pick: (repo: string) => void;
  changeRef: (ref: string) => void;
  changeGroups: (groups: string[]) => void;
  check: ConnectCheck;
  hint: string | null;
  isHintUnsaved: boolean;
  canSave: boolean;
  saveError: Error | null;
  submit: () => void;
  saveCreated: () => void;
}

function getConnectCheck(
  isOff: boolean,
  repositoryQuery: UseQueryResult<SkillsRepository | null, Error>,
  entriesQuery: UseQueryResult<SharedSkillEntry[], Error>,
): ConnectCheck {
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
    groupCount: new Set(entriesQuery.data.map((entry) => entry.group)).size,
  };
}

interface EntriesPlace {
  repo: string;
  ref: string;
}

function getEntriesPlace(
  repo: string,
  gitRef: string,
  found: SkillsRepository | null,
): EntriesPlace {
  if (found === null || found.headSha === "") {
    return { repo: "", ref: gitRef };
  }
  return { repo, ref: gitRef === "" ? found.repository.default_branch : gitRef };
}

function getSavedHint(isJustSaved: boolean, savedRepo: string): string | null {
  if (isJustSaved) {
    return "설정 파일(.github/claude.yml)에 저장했어요. 다음 실행부터 적용돼요.";
  }
  return savedRepo === "" ? null : "바뀐 것이 없어요.";
}

function getUnsavedHint(isOff: boolean, isReadable: boolean, hasNoSkills: boolean): string {
  if (isOff) {
    return "저장하면 공유 스킬을 꺼요.";
  }
  if (!isReadable) {
    return "저장소를 읽을 수 있어야 저장할 수 있어요.";
  }
  if (hasNoSkills) {
    return "스킬이 없는 저장소지만 저장할 수 있어요.";
  }
  return "바뀐 것이 있어요 · 저장해야 적용돼요";
}

export function useSkillsConnectCard(
  values: Record<string, string>,
  save: UseMutationResult<void, Error, Record<string, string>>,
): SkillsConnectCardView {
  const savedRepo = values.CLAUDE_SKILLS_REPO ?? "";
  const savedRef = values.CLAUDE_SKILLS_REF ?? "";
  const savedGroups = splitNames(values.CLAUDE_SKILLS_GROUPS);
  const [repo, setRepo] = useState(savedRepo);
  const [gitRef, setGitRef] = useState(savedRef);
  const [groups, setGroups] = useState<string[]>(savedGroups);
  const [isFinding, setIsFinding] = useState(false);
  const findButtonRef = useRef<HTMLButtonElement>(null);
  const repositoryQuery = useGetSkillsRepository(repo);
  const found = repositoryQuery.data ?? null;
  const entriesPlace = getEntriesPlace(repo, gitRef, found);
  const entriesQuery = useGetSkillEntries(entriesPlace.repo, entriesPlace.ref);
  const isOff = repo === "";
  const isChanged = !isSameConnection(
    { repo: savedRepo, ref: savedRef, groups: savedGroups },
    { repo, ref: gitRef, groups },
  );
  const isReadable = isOff || found !== null;
  const changeHint = isChanged
    ? getUnsavedHint(isOff, isReadable, entriesQuery.data?.length === 0)
    : getSavedHint(save.isSuccess, savedRepo);

  function toggleFinder() {
    setIsFinding(!isFinding);
  }

  function closeFinder() {
    setIsFinding(false);
    findButtonRef.current?.focus();
  }

  function pick(picked: string) {
    if (picked !== repo) {
      setGitRef(picked === savedRepo ? savedRef : "");
      setGroups(picked === savedRepo ? savedGroups : []);
    }
    setRepo(picked);
    closeFinder();
  }

  function submit() {
    save.mutate(makeConnectionSettings(repo, gitRef, groups));
  }

  function saveCreated() {
    save.mutate(makeConnectionSettings(repo, "", []));
  }

  return {
    savedRepo,
    savedRef: repo === savedRepo ? savedRef : "",
    repo,
    gitRef,
    groups,
    isOff,
    isFinding,
    findButtonRef,
    toggleFinder,
    closeFinder,
    pick,
    changeRef: setGitRef,
    changeGroups: setGroups,
    check: getConnectCheck(isOff, repositoryQuery, entriesQuery),
    hint: save.isPending ? "저장하는 중이에요." : changeHint,
    isHintUnsaved: isChanged && !save.isPending,
    canSave: !save.isPending && isChanged && isReadable,
    saveError: save.error,
    submit,
    saveCreated,
  };
}
