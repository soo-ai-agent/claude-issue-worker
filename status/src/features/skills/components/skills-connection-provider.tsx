import type { JSX, ReactNode } from "react";

import { SkillsConnectionContext } from "@/features/skills/hooks/use-skills-connection";
import { useSkillsConnectionProvider } from "@/features/skills/hooks/use-skills-connection-provider";
import type { SkillsConnection } from "@/features/skills/types/skills-connection";

/**
 * 설정 파일과 공유 스킬 저장소를 한 번 읽어 아래 스킬 화면들이 함께 쓰게 합니다.
 * 설정 파일 조회에는 받아 둔 값을 믿는 시간(staleTime)이 없어, 화면마다 따로 읽으면 탭을 오갈 때마다 다시 받아요.
 */
export function SkillsConnectionProvider({ children }: { children: ReactNode }): JSX.Element {
  const connection: SkillsConnection = useSkillsConnectionProvider();
  return <SkillsConnectionContext.Provider value={connection}>{children}</SkillsConnectionContext.Provider>;
}
