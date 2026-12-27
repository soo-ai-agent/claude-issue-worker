import { useCreateSkillsRepository } from "@/features/skills/hooks/use-create-skills-repository";
import { useGetSkillsRepository } from "@/features/skills/hooks/use-get-skills-repository";

export interface SkillsRepositoryMissing {
  readonly status: "missing";
  readonly isCreating: boolean;
  readonly createError: Error | null;
  readonly create: (onCreated: () => void, onSettled: () => void) => void;
}

export interface SkillsRepositoryFound {
  readonly status: "success";
  readonly canWrite: boolean;
  readonly isPrivate: boolean;
  readonly hasCommits: boolean;
  readonly defaultBranch: string;
}

export type SkillsRepositoryCheckView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | SkillsRepositoryMissing
  | SkillsRepositoryFound;

export function useSkillsRepositoryCheck(repo: string): SkillsRepositoryCheckView {
  const repositoryQuery = useGetSkillsRepository(repo);
  const creating = useCreateSkillsRepository();

  function create(onCreated: () => void, onSettled: () => void) {
    creating.mutate(repo, { onSuccess: onCreated, onSettled: onSettled });
  }

  if (repositoryQuery.isPending) {
    return { status: "pending" };
  }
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
