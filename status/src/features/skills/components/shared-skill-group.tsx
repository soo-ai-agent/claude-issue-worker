import type { JSX } from "react";
import { Link } from "react-router-dom";

import { StatusBadge } from "@/components/ui/status-badge";
import { skillPath } from "@/config/paths";
import type { SharedSkill } from "@/features/skills/types/shared-skill";
import type { SkillGroup } from "@/features/skills/utils/shared-skills";
import { StatusTone } from "@/types/status-tone";
import skillStyles from "./shared-skills.module.css";

/** 그룹 하나의 스킬을 접은 목록으로 보여 줍니다. 찾는 중(isOpen)이면 펼쳐 둡니다. */
export function SharedSkillGroup({ group, localNames, isOpen }: { group: SkillGroup<SharedSkill>; localNames: ReadonlySet<string>; isOpen: boolean }): JSX.Element {
  return (
    <details className={skillStyles.groupBox} open={isOpen}>
      <summary className={skillStyles.groupTitle}>
        <span className="data">{group.group}</span>
        <span className={skillStyles.count}>{group.skills.length}개</span>
      </summary>
      <ul className={skillStyles.rows}>
        {group.skills.map((skill: SharedSkill): JSX.Element => (
          <li key={skill.path}>
            <Link className={skillStyles.row} to={skillPath(skill.group, skill.name)}>
              <span className={skillStyles.name}>{skill.name}</span>
              {skill.description === ""
                ? <span className={skillStyles.emptySummary}>설명이 없어요.</span>
                : <span className={skillStyles.summary}>{skill.description}</span>}
              <span>{localNames.has(skill.name) ? <StatusBadge tone={StatusTone.WAITING} label="로컬이 덮음" /> : null}</span>
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}
