import { Link } from "react-router-dom";

import { NoValue } from "@/components/ui/no-value";
import { StatusBadge } from "@/components/ui/status-badge";
import { getIssuePath } from "@/config/paths";
import {
  DRAFT_STATE_TEXT,
  DRAFT_STATE_TONE,
  DraftState,
  type DraftSummary,
  getDraftThreadPath,
} from "@/features/dashboard/utils/draft-threads";
import { getFullTimeText, getShortTimeText } from "@/utils/time";
import tableStyles from "@/components/ui/data-table.module.css";
import styles from "./draft-list.module.css";

const OPEN_LINK_TEXT: Partial<Record<DraftState, string>> = {
  [DraftState.HAS_ISSUE]: "대화 보기",
  [DraftState.READY]: "이어서 맡기기",
};

export interface DraftListRowProps {
  summary: DraftSummary;
  isSelected: boolean;
  onToggle: (id: string) => void;
}

export function DraftListRow({ summary, isSelected, onToggle }: DraftListRowProps) {
  const isAnswering = summary.state === DraftState.ANSWERING;
  return (
    <tr>
      <td className={styles.check}>
        <input
          type="checkbox"
          aria-label={`${summary.label} 고르기`}
          checked={isSelected}
          disabled={isAnswering}
          title={isAnswering ? "Claude 가 답하는 중이라 지금은 지울 수 없어요" : undefined}
          onChange={() => onToggle(summary.id)}
        />
      </td>
      <td className={tableStyles.wrap}>
        <Link className={tableStyles.title} to={getDraftThreadPath(summary.id)}>
          {summary.label}
        </Link>
      </td>
      <td>
        <StatusBadge
          tone={DRAFT_STATE_TONE[summary.state]}
          label={DRAFT_STATE_TEXT[summary.state]}
        />
      </td>
      <td>{summary.checklistCount === 0 ? <NoValue /> : `${summary.checklistCount}개`}</td>
      <td>{summary.turnCount}번</td>
      <td>
        <time dateTime={summary.lastAt} title={getFullTimeText(summary.lastAt)}>
          {getShortTimeText(summary.lastAt)}
        </time>
      </td>
      <td>
        <div className={tableStyles.actions}>
          {summary.issueNumber === null ? null : (
            <Link to={getIssuePath(summary.issueNumber, "overview")}>
              #{summary.issueNumber} 보기
            </Link>
          )}
          <Link to={getDraftThreadPath(summary.id)}>
            {OPEN_LINK_TEXT[summary.state] ?? "이어 하기"}
          </Link>
        </div>
      </td>
    </tr>
  );
}
