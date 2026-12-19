import type { UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { SKILLS_PATH } from "@/config/dashboard";
import { useGetSkillPulls } from "@/features/settings/hooks/use-get-skill-pulls";
import type { PullRequest } from "@/types/github";
import { StatusTone } from "@/types/status-tone";
import skillStyles from "@styles/features/settings/components/shared-skills.module.css";

/** 대시보드가 연, 아직 열린 스킬 PR 입니다. */
export function SharedSkillPulls({ repo }: { repo: string }): JSX.Element {
  const pullsQuery: UseQueryResult<readonly PullRequest[], Error> = useGetSkillPulls(repo);
  if (pullsQuery.isPending) {
    return <QueryLoading />;
  }
  if (pullsQuery.isLoadingError) {
    return <QueryErrorNotice error={pullsQuery.error} />;
  }
  if (pullsQuery.data.length === 0) {
    return (
      <EmptyState
        title="검토 중인 스킬 PR 이 없어요."
        description="목록에서 스킬을 새로 만들거나 고치면, 머지를 기다리는 PR 이 여기에 모여요."
        action={<Link className="button" to={`${SKILLS_PATH}/list`}>스킬 목록 보기</Link>}
      />
    );
  }
  return (
    <div className={skillStyles.groupBox}>
      <div className={`${skillStyles.groupTitle} ${skillStyles.staticTitle}`}>
        <span>열린 PR</span>
        <span className={skillStyles.count}>{pullsQuery.data.length}개</span>
      </div>
      <ul className={skillStyles.rows}>
        {pullsQuery.data.map((pull: PullRequest) => (
          <li key={pull.number}>
            <a className={`${skillStyles.row} ${skillStyles.pullRow}`} href={pull.html_url} target="_blank" rel="noreferrer">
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
