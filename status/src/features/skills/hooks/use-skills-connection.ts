import { useQuery } from "@tanstack/react-query";
import { createContext, useContext } from "react";

import { sharedSkillsOptions, skillsRepositoryOptions } from "@/features/skills/api/shared-skills";
import { makeLoaded } from "@/features/skills/utils/loaded";
import { splitNames } from "@/features/skills/utils/shared-skills";
import type { Loaded, SharedSkill, SkillsRepository } from "@/features/skills/types";

interface SkillsConnection {
  values: Record<string, string>;
  repo: string;
  pinnedRef: string;
  readRef: string;
  groups: string[];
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

export function useReadSkillsConnection(values: Record<string, string>): SkillsConnection {
  const repo = values.CLAUDE_SKILLS_REPO ?? "";
  const pinnedRef = values.CLAUDE_SKILLS_REF ?? "";
  const repositoryQuery = useQuery(skillsRepositoryOptions(repo));
  const found = repositoryQuery.data;
  const defaultBranch = found?.repository.default_branch ?? "";
  const readRef = pinnedRef === "" ? defaultBranch : pinnedRef;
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
