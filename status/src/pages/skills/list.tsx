import { type UseQueryResult } from "@tanstack/react-query";
import { useState, type ChangeEvent, type JSX } from "react";
import { Link } from "react-router";

import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { getSkillPath } from "@/config/paths";
import { SkillsUnavailable } from "@/features/skills/components/skills-unavailable";
import styles from "@/features/skills/components/shared-skills.module.css";
import { useConnectedSkills, type ConnectedSkills } from "@/features/skills/hooks/use-connected-skills";
import { useSkillsConnection, type SkillsConnection } from "@/features/skills/hooks/use-skills-connection";
import { filterSkills, groupSkills } from "@/features/skills/utils/shared-skills";
import { shortenRef } from "@/features/skills/utils/skill-source";
import type { SharedSkill } from "@/features/skills/types/shared-skill";
import type { SkillsUnavailableView } from "@/features/skills/types/skills-unavailable-view";
import { type Skill } from "@/lib/github/setup";
import { StatusTone } from "@/types/status-tone";
import baseStyles from "@/components/ui/base.module.css";
import { useGetLocalSkills } from "@/hooks/use-get-local-skills";

export function SkillListRoute(): JSX.Element {
  const { values }: SkillsConnection = useSkillsConnection();
  const connected: SkillsUnavailableView | ConnectedSkills = useConnectedSkills();
  const localQuery: UseQueryResult<Skill[], Error> = useGetLocalSkills(values.CLAUDE_ADD_DIRS ?? "");
  const [filter, setFilter] = useState<string>("");

  if (connected.status !== "success") {
    return <SkillsUnavailable view={connected} />;
  }
  const { repo, readRef, canWrite, skills }: ConnectedSkills = connected;
  const localSkills: Skill[] = localQuery.data ?? [];
  const localNames: string[] = localSkills.map((skill: Skill): string => skill.name);
  const isSearching: boolean = filter.trim() !== "";
  const foundSkills: SharedSkill[] = filterSkills(skills, filter);

  return (
    <>
      <div className={styles.toolbar}>
        <span className={styles.meta}>
          <code className={baseStyles.data}>{repo}</code> 의 커밋{" "}
          <code className={baseStyles.data} title={readRef}>
            {shortenRef(readRef)}
          </code>{" "}
          기준 · 스킬 <span className={baseStyles.data}>{skills.length}개</span>
        </span>
        {!canWrite ? <span className={styles.meta}>읽기 전용 토큰이라 새 스킬을 올릴 수 없어요.</span> : <></>}
      </div>
      <input
        className={styles.search}
        type="search"
        aria-label="스킬 찾기"
        placeholder="이름, 그룹, 설명으로 찾기"
        value={filter}
        onChange={(event: ChangeEvent<HTMLInputElement, HTMLInputElement>): void => setFilter(event.target.value)}
      />
      {skills.length === 0 ? <EmptyState title="이 버전에 공유 스킬이 없어요." description="새 스킬을 만들어 PR 로 올리고 병합하면 여기에 보여요." /> : <></>}
      {skills.length > 0 && foundSkills.length === 0 ? <EmptyState title="찾는 스킬이 없어요." description="다른 이름이나 그룹으로 찾아 보세요." /> : <></>}
      {groupSkills(foundSkills).map(
        ({ group, skills: groupedSkills }): JSX.Element => (
          <SkillGroup
            // 찾기를 시작하거나 끝내면 새로 그려, 손으로 접고 편 것을 처음으로 되돌린다
            key={`${group}:${isSearching}`}
            group={group}
            skills={groupedSkills}
            localNames={localNames}
            isOpen={isSearching}
          />
        ),
      )}
    </>
  );
}

interface SkillGroupProps {
  group: string;
  skills: SharedSkill[];
  localNames: string[];
  isOpen: boolean;
}

function SkillGroup({ group, skills, localNames, isOpen }: SkillGroupProps): JSX.Element {
  return (
    <details className={styles.groupBox} open={isOpen}>
      <summary className={styles.groupTitle}>
        <span className={baseStyles.data}>{group}</span>
        <span className={styles.count}>{skills.length}개</span>
      </summary>
      <ul className={styles.rows}>
        {skills.map(
          (skill: SharedSkill): JSX.Element => (
            <li key={skill.path}>
              <Link className={styles.row} to={getSkillPath(skill.group, skill.name)}>
                <span className={styles.name}>{skill.name}</span>
                {skill.description === "" ? <span className={styles.emptySummary}>설명이 없어요.</span> : <span className={styles.summary}>{skill.description}</span>}
                <span>{localNames.includes(skill.name) ? <StatusBadge tone={StatusTone.WAITING} label="로컬이 덮음" /> : <></>}</span>
              </Link>
            </li>
          ),
        )}
      </ul>
    </details>
  );
}
