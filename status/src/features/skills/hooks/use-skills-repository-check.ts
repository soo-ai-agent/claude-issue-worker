import { skillsRepositoryOptions } from "@/features/skills/api/shared-skills";
import { useQuery } from "@tanstack/react-query";
import { useCreateSkillsRepository } from "@/features/skills/hooks/use-create-skills-repository";

export interface SkillsRepositoryMissing {
  status: "missing";
  isCreating: boolean;
  createError: Error | null;
  create: (onCreated: () => void, onSettled: () => void) => void;
}

export interface SkillsRepositoryFound {
  status: "success";
  canWrite: boolean;
  isPrivate: boolean;
  hasCommits: boolean;
  defaultBranch: string;
}

export type SkillsRepositoryCheckView =
  | { status: "pending" }
  | { status: "error"; error: Error }
  | SkillsRepositoryMissing
  | SkillsRepositoryFound;

export function useSkillsRepositoryCheck(repo: string): SkillsRepositoryCheckView {
  const repositoryQuery = useQuery(skillsRepositoryOptions(repo));
  const creating = useCreateSkillsRepository();

  function create(onCreated: () => void, onSettled: () => void) {
    creating.mutate(repo, { onSuccess: onCreated, onSettled });
  }

  if (repositoryQuery.isPending) {
    return { status: "pending" };
  }
  if (repositoryQuery.isLoadingError) {
    return { status: "error", error: repositoryQuery.error };
  }
  if (repositoryQuery.data === null) {
    return {
      status: "missing",
      isCreating: creating.isPending,
      createError: creating.error,
      create,
    };
  }
  return {
    status: "success",
    canWrite: repositoryQuery.data.repository.permissions?.push === true,
    isPrivate: repositoryQuery.data.repository.private,
    hasCommits: repositoryQuery.data.headSha !== "",
    defaultBranch: repositoryQuery.data.repository.default_branch,
  };
}
