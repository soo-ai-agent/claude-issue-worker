import type { UseMutationResult } from "@tanstack/react-query";

import type { SkillsRepository } from "@/features/skills/types/skills-repository";
import { useChangeSettings } from "@/features/skills/hooks/use-change-settings";
import { useSkillsConnection } from "@/features/skills/hooks/use-skills-connection";

export interface SkillsRepositorySettingsView {
  values: Record<string, string>;
  connectionKey: string;
  save: UseMutationResult<void, Error, Record<string, string>>;
  repo: string;
  pinnedRef: string;
  skillsRepository: SkillsRepository | null;
}

export function useSkillsRepositorySettings(): SkillsRepositorySettingsView {
  const connection = useSkillsConnection();
  const { repo, pinnedRef, groups, repository } = connection.source;
  const save = useChangeSettings();
  return {
    values: connection.settings.status === "success" ? connection.settings.data : {},
    connectionKey: `${repo}@${pinnedRef}#${groups.join(",")}`,
    save,
    repo,
    pinnedRef,
    skillsRepository: repo !== "" && repository.status === "success" ? repository.data : null,
  };
}
