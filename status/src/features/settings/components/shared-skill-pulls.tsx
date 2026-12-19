import type { UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { useGetSkillPulls } from "@/features/settings/hooks/use-get-skill-pulls";
import type { PullRequest } from "@/types/github";
import styles from "@styles/app/routes/settings/settings.module.css";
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
    return <p>검토 중인 스킬 PR 이 없어요.</p>;
  }
  return (
    <ul className={skillStyles.rows}>
      {pullsQuery.data.map((pull: PullRequest) => (
        <li key={pull.number}>
          <a className={skillStyles.row} href={pull.html_url} target="_blank" rel="noreferrer">
            <span className={skillStyles.name}>#{pull.number} {pull.title}</span>
            <span className={`${skillStyles.summary} ${styles.code}`}>{pull.head.ref}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
