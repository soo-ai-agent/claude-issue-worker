import type { JSX } from "react";
import { Link } from "react-router-dom";

import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { SKILLS_LIST_PATH } from "@/config/paths";
import { SkillsUnavailable } from "@/features/skills/components/skills-unavailable";
import { type SharedSkillPullsView, useSharedSkillPulls } from "@/features/skills/hooks/use-shared-skill-pulls";
import type { PullRequest } from "@/types/github/pull-request";
import { StatusTone } from "@/types/status-tone";
import skillStyles from "./shared-skills.module.css";

/** 대시보드가 연, 아직 열린 스킬 PR 입니다. */
export function SharedSkillPulls(): JSX.Element {
  const view: SharedSkillPullsView = useSharedSkillPulls();
  if (view.status !== "success") {
    return <SkillsUnavailable view={view} />;
  }
  if (view.pulls.length === 0) {
    return (
      <EmptyState
        title="검토 중인 스킬 PR 이 없어요."
        description="스킬을 만들거나 고치면 여기에 모여요."
        action={<Link className="button" to={SKILLS_LIST_PATH}>스킬 목록 보기</Link>}
      />
    );
  }
  return (
    <div className={skillStyles.groupBox}>
      <div className={skillStyles.staticGroupTitle}>
        <span>열린 PR</span>
        <span className={skillStyles.count}>{view.pulls.length}개</span>
      </div>
      <ul className={skillStyles.rows}>
        {view.pulls.map((pull: PullRequest): JSX.Element => (
          <li key={pull.number}>
            <a className={skillStyles.pullLinkRow} href={pull.html_url} target="_blank" rel="noreferrer">
              <StatusBadge tone={StatusTone.WAITING} label="검토 중" />
              <span className={skillStyles.pullText}>
                <span className={skillStyles.name}>
                  <span className={skillStyles.number}>#{pull.number}</span>{pull.title}
                </span>
                <span className={skillStyles.summary}>{pull.head.ref}</span>
              </span>
              <span className={skillStyles.external} aria-hidden="true">GitHub ↗</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
