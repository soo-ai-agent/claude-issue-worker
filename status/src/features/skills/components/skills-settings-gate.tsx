import type { JSX, ReactNode } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { useSkillsConnection } from "@/features/skills/hooks/use-skills-connection";
import type { SkillsConnection } from "@/features/skills/types/skills-connection";

/** 설정 파일을 읽은 뒤에만 children(스킬 화면)을 그립니다. */
export function SkillsSettingsGate({ children }: { children: ReactNode }): JSX.Element {
  const connection: SkillsConnection = useSkillsConnection();
  if (connection.settings.status === "pending") {
    return <QueryLoading />;
  }
  if (connection.settings.status === "error") {
    return <QueryErrorNotice error={connection.settings.error} />;
  }
  return <>{children}</>;
}
