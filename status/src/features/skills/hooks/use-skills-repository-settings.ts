import type { UseMutationResult } from "@tanstack/react-query";

import type { SkillsRepository } from "@/features/skills/types/skills-repository";
import { useChangeSettings } from "@/features/skills/hooks/use-change-settings";
import { useSkillsConnection } from "@/features/skills/hooks/use-skills-connection";
import type { SkillsConnection } from "@/features/skills/types/skills-connection";

export interface SkillsRepositorySettingsView {
  readonly values: Readonly<Record<string, string>>;
  readonly connectionKey: string;
  readonly save: UseMutationResult<void, Error, Readonly<Record<string, string>>>;
  readonly repo: string;
  readonly pinnedRef: string;
  readonly skillsRepository: SkillsRepository | null;
}

export function useSkillsRepositorySettings(): SkillsRepositorySettingsView {
  const connection: SkillsConnection = useSkillsConnection();
  const { repo, pinnedRef, groups, repository } = connection.source;
  const save: UseMutationResult<void, Error, Readonly<Record<string, string>>> = useChangeSettings();
  return {
    values: connection.settings.status === "success" ? connection.settings.data : {},
    connectionKey: `${repo}@${pinnedRef}#${groups.join(",")}`,
    save: save,
    repo: repo,
    pinnedRef: pinnedRef,
    skillsRepository: repo !== "" && repository.status === "success" ? repository.data : null,
  };
}
