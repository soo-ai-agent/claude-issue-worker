import type { JSX } from "react";

import { Section } from "@/components/ui/section";
import { LoosePullRequestRow } from "@/features/dashboard/components/issue-list/loose-pull-request-row";
import type { PullRequest } from "@/types/github/pull-request";
import tableStyles from "@/components/ui/data-table.module.css";
import styles from "./issue-list.module.css";

/** 이슈 목록의 PR 칸에 나오지 않는 열린 PR 을 모아 보여 줍니다. */
export function LoosePullRequests({ pullRequests }: { readonly pullRequests: readonly PullRequest[] }): JSX.Element {
  return (
    <div className={styles.below}>
      <Section
        title="이슈 목록에 없는 열린 PR"
        description="이슈에서 claude 라벨이 빠졌거나 오래전에 닫힌 이슈의 PR 이에요."
        card={false}
      >
        <div className={tableStyles.scroll}>
          <table className={tableStyles.table} aria-label="이슈 목록에 없는 열린 PR">
            <thead>
              <tr>
                <th scope="col">번호</th>
                <th scope="col">제목</th>
                <th scope="col">이슈</th>
                <th scope="col">브랜치</th>
              </tr>
            </thead>
            <tbody>
              {pullRequests.map((pullRequest: PullRequest): JSX.Element => <LoosePullRequestRow key={pullRequest.number} pullRequest={pullRequest} />)}
            </tbody>
          </table>
        </div>
      </Section>
    </div>
  );
}
