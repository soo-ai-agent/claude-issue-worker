import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";

import type { SkillsRepository } from "@/features/skills/types/skills-repository";
import { useCreateSkillsRepository } from "@/features/skills/hooks/use-create-skills-repository";
import { useGetSkillsRepository } from "@/features/skills/hooks/use-get-skills-repository";

export interface SkillsRepositoryMissing {
  // 저장소가 없거나 토큰이 볼 수 없다. 이 이름으로 새로 만들 수 있다
  readonly status: "missing";
  readonly isCreating: boolean;
  readonly createError: Error | null;
  // 저장소를 만든다. onCreated 는 만든 뒤에, onSettled 는 성공하든 실패하든 끝나면 부른다
  readonly create: (onCreated: () => void, onSettled: () => void) => void;
}

export interface SkillsRepositoryFound {
  readonly status: "success";
  readonly canWrite: boolean;
  readonly isPrivate: boolean;
  // 커밋이 하나도 없는 저장소면 false. 버전과 그룹을 고를 수 없다
  readonly hasCommits: boolean;
  readonly defaultBranch: string;
}

export type SkillsRepositoryCheckView =
  // 읽는 중이다. 읽는 중이라는 말은 카드의 알림 자리가 한다
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | SkillsRepositoryMissing
  | SkillsRepositoryFound;

/** 고른 스킬 저장소를 읽어, 없으면 만들 수 있게 하고 있으면 버전과 그룹을 고를 재료를 돌려줍니다. */
export function useSkillsRepositoryCheck(repo: string): SkillsRepositoryCheckView {
  // 연결 카드와 같은 조회 옵션이라 한 번만 읽는다
  const repositoryQuery: UseQueryResult<SkillsRepository | null, Error> = useGetSkillsRepository(repo);
  const creating: UseMutationResult<void, Error, string> = useCreateSkillsRepository();

  function create(onCreated: () => void, onSettled: () => void): void {
    creating.mutate(repo, { onSuccess: onCreated, onSettled: onSettled });
  }

  // 아직 받는 중이다
  if (repositoryQuery.isPending) {
    return { status: "pending" };
  }
  // 한 번도 받지 못하고 실패했다
  if (repositoryQuery.isLoadingError) {
    return { status: "error", error: repositoryQuery.error };
  }
  if (repositoryQuery.data === null) {
    return { status: "missing", isCreating: creating.isPending, createError: creating.error, create: create };
  }
  return {
    status: "success",
    canWrite: repositoryQuery.data.repository.permissions?.push === true,
    isPrivate: repositoryQuery.data.repository.private,
    hasCommits: repositoryQuery.data.headSha !== "",
    defaultBranch: repositoryQuery.data.repository.default_branch,
  };
}
