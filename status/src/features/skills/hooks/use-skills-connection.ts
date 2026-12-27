// 연결한 스킬 저장소와 그 안의 스킬. 「스킬」 메뉴의 틀(SkillsLayout)이 한 번 읽어 탭 화면들과 나눠 쓴다
import { useQuery } from "@tanstack/react-query";
import { createContext, useContext } from "react";

import { sharedSkillsOptions, skillsRepositoryOptions } from "@/features/skills/api/shared-skills";
import { makeLoaded } from "@/features/skills/utils/loaded";
import { splitNames } from "@/features/skills/utils/shared-skills";
import type { Loaded, SharedSkill, SkillsRepository } from "@/features/skills/types";

interface SkillsConnection {
  // 설정 파일(.github/claude.yml)에 적힌 값
  values: Record<string, string>;
  // 연결한 저장소가 없으면 빈 글자다
  repo: string;
  // 설정에 적은 버전. 빈 글자면 기본 브랜치를 따라간다
  pinnedRef: string;
  // 실제로 읽는 브랜치, 태그, 커밋
  readRef: string;
  // 엔진이 싣게 고른 그룹. 비면 모든 그룹이다
  groups: string[];
  // 저장소가 없거나 볼 수 없으면 data 가 null 이다
  repository: Loaded<SkillsRepository | null>;
  shared: Loaded<SharedSkill[]>;
}

export const SkillsConnectionContext = createContext<SkillsConnection | null>(null);

export function useSkillsConnection(): SkillsConnection {
  const connection = useContext(SkillsConnectionContext);
  if (connection === null) {
    throw new Error("useSkillsConnection 은 SkillsLayout 안에서만 부른다");
  }
  return connection;
}

// 설정에 적힌 저장소와 버전으로 스킬을 읽는다
export function useReadSkillsConnection(values: Record<string, string>): SkillsConnection {
  const repo = values.CLAUDE_SKILLS_REPO ?? "";
  const pinnedRef = values.CLAUDE_SKILLS_REF ?? "";
  const repositoryQuery = useQuery(skillsRepositoryOptions(repo));
  const found = repositoryQuery.data;
  const defaultBranch = found?.repository.default_branch ?? "";
  const readRef = pinnedRef === "" ? defaultBranch : pinnedRef;
  // 저장소를 볼 수 있을 때만 스킬을 묻는다. 이름을 비우면 묻지 않는다
  const readableRepo = found ? repo : "";
  const sharedQuery = useQuery(sharedSkillsOptions(readableRepo, readRef));

  return {
    values,
    repo,
    pinnedRef,
    readRef,
    groups: splitNames(values.CLAUDE_SKILLS_GROUPS),
    repository: makeLoaded(
      repositoryQuery.isPending,
      repositoryQuery.isLoadingError,
      repositoryQuery.error,
      repositoryQuery.data,
    ),
    shared: makeLoaded(
      sharedQuery.isPending,
      sharedQuery.isLoadingError,
      sharedQuery.error,
      sharedQuery.data,
    ),
  };
}
