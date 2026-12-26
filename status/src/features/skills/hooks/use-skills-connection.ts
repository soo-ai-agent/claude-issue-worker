import { type Context, createContext, useContext } from "react";

import type { SkillsConnection } from "@/features/skills/types/skills-connection";

export const SkillsConnectionContext: Context<SkillsConnection | null> = createContext<SkillsConnection | null>(null);

/** 스킬 화면들이 함께 읽는 설정 값과 공유 스킬 저장소입니다. 한 곳(SkillsConnectionProvider)이 읽어 둔 것을 함께 써요. */
export function useSkillsConnection(): SkillsConnection {
  const connection: SkillsConnection | null = useContext(SkillsConnectionContext);
  if (connection === null) {
    throw new Error("useSkillsConnection 은 SkillsConnectionProvider 안에서만 부른다");
  }
  return connection;
}
