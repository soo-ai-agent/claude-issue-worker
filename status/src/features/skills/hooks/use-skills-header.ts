import { useSkillsConnection } from "@/features/skills/hooks/use-skills-connection";
import type { SkillsConnection } from "@/features/skills/types/skills-connection";

/** 스킬 저장소에 쓸 수 있는지 돌려줍니다. 저장소를 읽기 전이나 읽지 못했을 때는 false 예요. */
export function useSkillsHeader(): boolean {
  const connection: SkillsConnection = useSkillsConnection();
  return connection.source.repository.status === "success" && connection.source.repository.data?.repository.permissions?.push === true;
}
