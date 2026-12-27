// 「스킬 › 저장소」 화면. 어느 저장소의 어느 버전에서 스킬을 받을지 고른다
import { SkillsConnectCard } from "@/features/skills/components/skills-connect-card";
import { SkillsVersionCard } from "@/features/skills/components/skills-version-card";
import { useChangeSettings } from "@/features/skills/hooks/use-change-settings";
import { useSkillsConnection } from "@/features/skills/hooks/use-skills-connection";

export function SkillsRepoRoute() {
  const { values, repo, pinnedRef, groups, repository } = useSkillsConnection();
  // 저장하면 연결 카드가 새로 그려지므로, 「저장했어요」 가 남게 저장 상태는 여기서 든다
  const save = useChangeSettings();
  const skillsRepository = repository.status === "success" ? repository.data : null;
  return (
    <>
      <SkillsConnectCard
        // 저장된 연결이 바뀌면 고르던 값을 버리고 저장된 값에서 다시 시작한다
        key={`${repo}@${pinnedRef}#${groups.join(",")}`}
        values={values}
        save={save}
      />
      {repo !== "" && skillsRepository !== null && (
        <SkillsVersionCard repo={repo} pinnedRef={pinnedRef} skillsRepository={skillsRepository} />
      )}
    </>
  );
}
