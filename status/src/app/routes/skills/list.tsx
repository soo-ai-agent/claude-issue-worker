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

// 커밋 sha 는 앞 7자리만 보인다. 브랜치나 태그 이름은 그대로 둔다
function shortRef(ref: string): string {
  return /^[0-9a-f]{40}$/.test(ref) ? ref.slice(0, 7) : ref;
}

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
              <code>{connected.repo}</code> 의 <code title={connected.readRef}>{shortRef(connected.readRef)}</code> 버전 · 스킬 {connected.skills.length}개
            </span>
            <div className={skillStyles.toolbarActions}>
              {connected.canWrite
                ? <Link className="button" data-variant="primary" to={NEW_SKILL_PATH}>새 스킬</Link>
                : <span className={styles.description}>지금 토큰은 읽기만 할 수 있어 새 스킬을 올릴 수 없어요.</span>}
            </div>
          </div>
          <SharedSkillList skills={connected.skills} localNames={localNames} />
        </>
      )}
    </SkillsGate>
  );
}
