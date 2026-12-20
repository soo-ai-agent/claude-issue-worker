import { type JSX, useState } from "react";
import { Link } from "react-router-dom";

import type { SharedSkill } from "@/api/shared-skills";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { skillPath } from "@/config/dashboard";
import { filterSkills, groupSkills, type SkillGroup } from "@/features/settings/utils/shared-skills";
import { StatusTone } from "@/types/status-tone";
import skillStyles from "@styles/features/settings/components/shared-skills.module.css";

/**
 * 공유 스킬을 그룹마다 접은 목록으로 보여 줍니다. 찾는 말을 적으면 맞는 그룹을 펼칩니다.
 *
 * localNames 는 작업 저장소 .claude/skills 의 스킬 이름입니다. 엔진은 이름이 같으면 로컬을 씁니다.
 */
export function SharedSkillList({ skills, localNames }: { skills: readonly SharedSkill[]; localNames: ReadonlySet<string> }): JSX.Element {
  const [filter, setFilter] = useState<string>("");
  const isSearching: boolean = filter.trim() !== "";
  const groups: SkillGroup<SharedSkill>[] = groupSkills(filterSkills(skills, filter));

  return (
    <>
      <input
        className={skillStyles.search}
        type="search"
        aria-label="스킬 찾기"
        placeholder="이름, 그룹, 설명으로 찾기"
        value={filter}
        onChange={(event): void => setFilter(event.target.value)}
      />
      {groups.length === 0
        ? (
          skills.length === 0
            ? <EmptyState title="이 버전에 공유 스킬이 없어요." description="새 스킬을 만들어 PR 로 올리고 병합하면 여기에 보여요." />
            : <EmptyState title="찾는 스킬이 없어요." description="다른 이름이나 그룹으로 찾아 보세요." />
        )
        : null}
      {groups.map(({ group, skills: found }: SkillGroup<SharedSkill>) => (
        // 찾기를 켜고 끌 때 다시 그려 펼침을 맞춘다
        <details key={`${group}:${isSearching}`} className={skillStyles.groupBox} open={isSearching}>
          <summary className={skillStyles.groupTitle}>
            <span className="data">{group}</span>
            <span className={skillStyles.count}>{found.length}개</span>
          </summary>
          <ul className={skillStyles.rows}>
            {found.map((skill: SharedSkill) => (
              <li key={skill.path}>
                <Link className={skillStyles.row} to={skillPath(skill.group, skill.name)}>
                  <span className={skillStyles.name}>{skill.name}</span>
                  {skill.description === ""
                    ? <span className={`${skillStyles.summary} ${skillStyles.summaryEmpty}`}>설명이 없어요.</span>
                    : <span className={skillStyles.summary}>{skill.description}</span>}
                  <span>{localNames.has(skill.name) ? <StatusBadge tone={StatusTone.WAITING} label="로컬이 덮음" /> : null}</span>
                </Link>
              </li>
            ))}
          </ul>
        </details>
      ))}
    </>
  );
}
