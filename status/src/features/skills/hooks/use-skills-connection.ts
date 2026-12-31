import { type UseQueryResult } from "@tanstack/react-query";
import { createContext, useContext, type Context } from "react";

import { makeLoaded } from "@/features/skills/utils/loaded";
import { splitNames } from "@/features/skills/utils/shared-skills";
import type { Loaded } from "@/features/skills/types/loaded";
import type { SharedSkill } from "@/features/skills/types/shared-skill";
import type { SkillsRepository } from "@/features/skills/types/skills-repository";
import { useGetSharedSkills } from "@/features/skills/hooks/use-get-shared-skills";
import { useGetSkillsRepository } from "@/features/skills/hooks/use-get-skills-repository";

export interface SkillsConnection {
  values: Record<string, string>;
  repo: string;
  pinnedRef: string;
  readRef: string;
  groups: string[];
  repository: Loaded<SkillsRepository | null>;
  shared: Loaded<SharedSkill[]>;
}

export const SkillsConnectionContext: Context<SkillsConnection | null> = createContext<SkillsConnection | null>(null);

export function useSkillsConnection(): SkillsConnection {
  const connection: SkillsConnection | null = useContext(SkillsConnectionContext);
  if (connection === null) {
    throw new Error("useSkillsConnection 은 SkillsLayout 안에서만 부른다");
  }
  return connection;
}

export function useReadSkillsConnection(values: Record<string, string>): SkillsConnection {
  const repo: string = values.CLAUDE_SKILLS_REPO ?? "";
  const pinnedRef: string = values.CLAUDE_SKILLS_REF ?? "";
  const repositoryQuery: UseQueryResult<SkillsRepository | null, Error> = useGetSkillsRepository(repo);
  const found: SkillsRepository | null | undefined = repositoryQuery.data;
  const defaultBranch: string = found?.repository.default_branch ?? "";
  const readRef: string = pinnedRef === "" ? defaultBranch : pinnedRef;
  const readableRepo: string = found ? repo : "";
  const sharedQuery: UseQueryResult<SharedSkill[], Error> = useGetSharedSkills(readableRepo, readRef);

  return {
    values,
    repo,
    pinnedRef,
    readRef,
    groups: splitNames(values.CLAUDE_SKILLS_GROUPS),
    repository: makeLoaded(repositoryQuery),
    shared: makeLoaded(sharedQuery),
  };
}
