import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { createContext, useContext, type Context } from "react";

import { sharedSkillsOptions, skillsRepositoryOptions } from "@/features/skills/api/shared-skills";
import { makeLoaded } from "@/features/skills/utils/loaded";
import { splitNames } from "@/features/skills/utils/shared-skills";
import type { Loaded, SharedSkill, SkillsRepository, SkillsRepositoryState } from "@/features/skills/types";

export interface SkillsConnection {
  values: Record<string, string>;
  repo: string;
  pinnedRef: string;
  readRef: string;
  groups: string[];
  repository: SkillsRepositoryState;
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

export function useSkillsRepository(repo: string): SkillsRepositoryState {
  const loaded: Loaded<SkillsRepository | null> = makeLoaded(useQuery(skillsRepositoryOptions(repo)));
  if (loaded.status !== "success") {
    return loaded;
  }
  return loaded.data === null ? { status: "unreadable" } : { status: "success", data: loaded.data };
}

export function useReadSkillsConnection(values: Record<string, string>): SkillsConnection {
  const repo: string = values.CLAUDE_SKILLS_REPO ?? "";
  const pinnedRef: string = values.CLAUDE_SKILLS_REF ?? "";
  const repository: SkillsRepositoryState = useSkillsRepository(repo);
  const isFound: boolean = repository.status === "success";
  const defaultBranch: string = repository.status === "success" ? repository.data.repository.default_branch : "";
  const readRef: string = pinnedRef === "" ? defaultBranch : pinnedRef;
  const sharedQuery: UseQueryResult<SharedSkill[], Error> = useQuery(sharedSkillsOptions(isFound ? repo : "", readRef));

  return {
    values,
    repo,
    pinnedRef,
    readRef,
    groups: splitNames(values.CLAUDE_SKILLS_GROUPS ?? ""),
    repository,
    shared: makeLoaded(sharedQuery),
  };
}
