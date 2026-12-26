import type { JSX } from "react";

import { SkillsConnectCard } from "@/features/skills/components/skills-connect-card";
import { SkillsVersionCard } from "@/features/skills/components/skills-version-card";
import { type SkillsRepositorySettingsView, useSkillsRepositorySettings } from "@/features/skills/hooks/use-skills-repository-settings";

export function SkillsRepositorySettings(): JSX.Element {
  const view: SkillsRepositorySettingsView = useSkillsRepositorySettings();
  return (
    <>
      <SkillsConnectCard key={view.connectionKey} values={view.values} save={view.save} />
      {view.skillsRepository === null
        ? null
        : <SkillsVersionCard repo={view.repo} pinnedRef={view.pinnedRef} skillsRepository={view.skillsRepository} />}
    </>
  );
}
