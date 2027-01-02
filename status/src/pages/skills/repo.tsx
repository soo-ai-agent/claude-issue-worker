import type { JSX } from "react";
import { SkillsConnectCard } from "@/features/skills/components/skills-connect-card";
import { SkillsVersionCard } from "@/features/skills/components/skills-version-card";
import { useSkillsConnection, type SkillsConnection } from "@/features/skills/hooks/use-skills-connection";

export function SkillsRepoRoute(): JSX.Element {
  const { repo, pinnedRef, groups, repository }: SkillsConnection = useSkillsConnection();
  return (
    <>
      <SkillsConnectCard saved={{ repo, ref: pinnedRef, groups }} />
      {repository.status === "success" ? <SkillsVersionCard repo={repo} pinnedRef={pinnedRef} skillsRepository={repository.data} /> : <></>}
    </>
  );
}
