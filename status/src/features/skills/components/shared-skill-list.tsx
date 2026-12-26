import type { ChangeEvent, JSX } from "react";

import { EmptyState } from "@/components/ui/empty-state";
import type { SharedSkill } from "@/features/skills/types/shared-skill";
import { SharedSkillGroup } from "@/features/skills/components/shared-skill-group";
import { SkillsUnavailable } from "@/features/skills/components/skills-unavailable";
import { type SharedSkillListView, useSharedSkillList } from "@/features/skills/hooks/use-shared-skill-list";
import type { SkillGroup } from "@/features/skills/utils/shared-skills";
import { shortRef } from "@/features/skills/utils/short-ref";
import skillStyles from "./shared-skills.module.css";

/** 공유 스킬을 그룹마다 접은 목록으로 보여 줍니다. 찾는 말을 적으면 맞는 그룹을 펼칩니다. */
export function SharedSkillList(): JSX.Element {
  const list: SharedSkillListView = useSharedSkillList();
  if (list.status !== "success") {
    return <SkillsUnavailable view={list} />;
  }
  return (
    <>
      <div className={skillStyles.toolbar}>
        <span className={skillStyles.meta}>
          <code className="data">{list.repo}</code> 의 커밋 <code className="data" title={list.readRef}>{shortRef(list.readRef)}</code> 기준 · 스킬 <span className="data">{list.skillCount}개</span>
        </span>
        {list.canWrite
          ? null
          : <span className={skillStyles.meta}>읽기 전용 토큰이라 새 스킬을 올릴 수 없어요.</span>}
      </div>
      <input
        className={skillStyles.search}
        type="search"
        aria-label="스킬 찾기"
        placeholder="이름, 그룹, 설명으로 찾기"
        value={list.filter}
        onChange={(event: ChangeEvent<HTMLInputElement>): void => list.changeFilter(event.target.value)}
      />
      {list.groups.length === 0
        ? (
          list.skillCount === 0
            ? <EmptyState title="이 버전에 공유 스킬이 없어요." description="새 스킬을 만들어 PR 로 올리고 병합하면 여기에 보여요." />
            : <EmptyState title="찾는 스킬이 없어요." description="다른 이름이나 그룹으로 찾아 보세요." />
        )
        : null}
      {list.groups.map((group: SkillGroup<SharedSkill>): JSX.Element => (
        // 찾기를 켜고 끌 때 다시 그려 펼침을 맞춘다
        <SharedSkillGroup key={`${group.group}:${list.isSearching}`} group={group} localNames={list.localNames} isOpen={list.isSearching} />
      ))}
    </>
  );
}
