import type { UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";
import { Link, useOutletContext } from "react-router-dom";

import type { Skill } from "@/api/setup";
import { NEW_SKILL_PATH } from "@/config/dashboard";
import { SharedSkillList } from "@/features/settings/components/shared-skill-list";
import { SkillsGate } from "@/features/settings/components/skills-gate";
import { useGetSkills } from "@/features/settings/hooks/use-get-skills";
import type { ConnectedSkills, SkillsOutlet } from "@/features/settings/types/skills-outlet";
import styles from "@styles/app/routes/settings/settings.module.css";
import skillStyles from "@styles/features/settings/components/shared-skills.module.css";

export function SkillListRoute(): JSX.Element {
  const outlet: SkillsOutlet = useOutletContext<SkillsOutlet>();
  // 로컬 스킬을 못 읽어도 목록은 보여 준다. 「로컬이 덮음」 표시만 빠진다
  const localQuery: UseQueryResult<readonly Skill[], Error> = useGetSkills(outlet.values.CLAUDE_ADD_DIRS ?? "");
  const localNames: ReadonlySet<string> = new Set((localQuery.data ?? []).map((skill: Skill) => skill.name));
  return (
    <SkillsGate outlet={outlet}>
      {(connected: ConnectedSkills) => (
        <>
          <div className={skillStyles.toolbar}>
            <span className={skillStyles.meta}>
              {connected.repo} · <code>{connected.readRef}</code> · {connected.skills.length}개
            </span>
            <div className={skillStyles.toolbarActions}>
              {connected.canWrite
                ? <Link className="button" data-variant="primary" to={NEW_SKILL_PATH}>새 스킬</Link>
                : <span className={styles.description}>이 토큰은 읽기만 할 수 있어 새 스킬을 올릴 수 없어요.</span>}
            </div>
          </div>
          <SharedSkillList skills={connected.skills} localNames={localNames} />
        </>
      )}
    </SkillsGate>
  );
}
