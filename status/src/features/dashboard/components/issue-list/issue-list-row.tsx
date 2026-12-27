import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { DueDate } from "@/components/ui/due-date";
import { NoValue } from "@/components/ui/no-value";
import { StatusBadge } from "@/components/ui/status-badge";
import { getIssuePath } from "@/config/paths";
import type { IssueRowView } from "@/features/dashboard/types/issue-row-view";
import { Stage } from "@/features/dashboard/types/stage";
import { STAGE_TEXT } from "@/features/dashboard/utils/stage";
import { getStageTone } from "@/features/dashboard/utils/status-tone";
import type { Issue } from "@/types/github/issue";
import { getFullTimeText, getShortTimeText } from "@/utils/time";
import tableStyles from "@/components/ui/data-table.module.css";
import styles from "./issue-list.module.css";

export function IssueListRow({
  row,
  onClose,
}: {
  row: IssueRowView;
  onClose: (issue: Issue) => void;
}) {
  const { issue, pullRequest, state } = row.card;
  return (
    <tr>
      <td className={tableStyles.number}>#{issue.number}</td>
      <td className={tableStyles.wrap}>
        <Link className={tableStyles.title} to={getIssuePath(issue.number, "overview")}>
          {issue.title}
        </Link>
      </td>
      <td>
        <StatusBadge tone={getStageTone(state)} label={STAGE_TEXT[state.stage]} />
      </td>
      <td className={`${tableStyles.wrap} ${styles.sentence}`}>{row.sentence ?? <NoValue />}</td>
      <td className={tableStyles.number}>
        {pullRequest === null ? (
          <NoValue />
        ) : (
          <a href={pullRequest.html_url} aria-label={`PR #${pullRequest.number} GitHub 에서 보기`}>
            #{pullRequest.number}
          </a>
        )}
      </td>
      <td>
        <DueDate milestone={issue.milestone} isOpen={issue.state === "open"} />
      </td>
      <td>
        <time dateTime={issue.updated_at} title={getFullTimeText(issue.updated_at)}>
          {getShortTimeText(issue.updated_at)}
        </time>
      </td>
      <td>
        <div className={tableStyles.actions}>
          {row.firstAction === null ? null : (
            <Link to={row.firstAction.path}>{row.firstAction.label}</Link>
          )}
          <Link to={getIssuePath(issue.number, "edit")}>고치기</Link>
          {state.stage === Stage.CLOSED ? null : (
            <Button data-variant="danger" onClick={() => onClose(issue)}>
              닫기
            </Button>
          )}
        </div>
      </td>
    </tr>
  );
}
