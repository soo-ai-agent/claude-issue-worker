import { SkillsConnectCard } from "@/features/skills/components/skills-connect-card";
import { SkillsVersionCard } from "@/features/skills/components/skills-version-card";
import { useChangeSettings } from "@/features/skills/hooks/use-change-settings";
import { useSkillsConnection } from "@/features/skills/hooks/use-skills-connection";

export function SkillsRepoRoute() {
  const { repo, pinnedRef, groups, repository } = useSkillsConnection();
  // 저장하면 연결 카드가 새로 그려지므로, 「저장했어요」 가 남게 저장 상태는 여기서 든다
  const save = useChangeSettings();
  const skillsRepository = repository.status === "success" ? repository.data : null;
  return (
    <>
      <SkillsConnectCard
        key={`${repo}@${pinnedRef}#${groups.join(",")}`}
        saved={{ repo, ref: pinnedRef, groups }}
        save={save}
      />
      {repo !== "" && skillsRepository !== null && (
        <SkillsVersionCard repo={repo} pinnedRef={pinnedRef} skillsRepository={skillsRepository} />
      )}
    </>
  );
}
