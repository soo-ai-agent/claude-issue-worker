import { createContext, useContext } from "react";

import type { SkillsConnection } from "@/features/skills/types/skills-connection";

export const SkillsConnectionContext = createContext<SkillsConnection | null>(null);

export function useSkillsConnection(): SkillsConnection {
  const connection = useContext(SkillsConnectionContext);
  if (connection === null) {
    throw new Error("useSkillsConnection 은 SkillsConnectionProvider 안에서만 부른다");
  }
  return connection;
}
