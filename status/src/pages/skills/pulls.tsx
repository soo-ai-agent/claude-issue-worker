import type { JSX } from "react";
import type { SkillsUnavailableView } from "@/features/skills/types/skills-unavailable-view";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { Link } from "react-router";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { SKILLS_LIST_PATH } from "@/config/paths";
import { skillPullsOptions } from "@/features/skills/api/shared-skills";
import { SkillsUnavailable } from "@/features/skills/components/skills-unavailable";
import styles from "@/features/skills/components/shared-skills.module.css";
import { useConnectedSkills, type ConnectedSkills } from "@/features/skills/hooks/use-connected-skills";
import type { PullRequest } from "@/types/github/pull-request";
import { StatusTone } from "@/types/status-tone";

export function SkillPullsRoute(): JSX.Element {
  const connected: SkillsUnavailableView | ConnectedSkills = useConnectedSkills();
  const repo: string = connected.status === "success" ? connected.repo : "";
  const pullsQuery: UseQueryResult<PullRequest[], Error> = useQuery(skillPullsOptions(repo));

  if (connected.status !== "success") {
    return <SkillsUnavailable view={connected} />;
  }
  if (pullsQuery.isPending) {
    return <QueryLoading />;
  }
  if (pullsQuery.isLoadingError) {
    return <QueryErrorNotice error={pullsQuery.error} />;
  }
  const pulls: PullRequest[] = pullsQuery.data;
  if (pulls.length === 0) {
    return (
      <EmptyState
        title="검토 중인 스킬 PR 이 없어요."
        description="스킬을 만들거나 고치면 여기에 모여요."
        action={
          <Link className="button" to={SKILLS_LIST_PATH}>
            스킬 목록 보기
          </Link>
        }
      />
    );
  }
  return (
    <div className={styles.groupBox}>
      <div className={styles.staticGroupTitle}>
        <span>열린 PR</span>
        <span className={styles.count}>{pulls.length}개</span>
      </div>
      <ul className={styles.rows}>
        {pulls.map(
          (pull: PullRequest): JSX.Element => (
            <li key={pull.number}>
              <PullLink pull={pull} />
            </li>
          ),
        )}
      </ul>
    </div>
  );
}

function PullLink({ pull }: { pull: PullRequest }): JSX.Element {
  return (
    <a className={styles.pullLinkRow} href={pull.html_url} target="_blank" rel="noreferrer">
      <StatusBadge tone={StatusTone.WAITING} label="검토 중" />
      <span className={styles.pullText}>
        <span className={styles.name}>
          <span className={styles.number}>#{pull.number}</span>
          {pull.title}
        </span>
        <span className={styles.summary}>{pull.head.ref}</span>
      </span>
      <span className={styles.external} aria-hidden="true">
        GitHub ↗
      </span>
    </a>
  );
}
