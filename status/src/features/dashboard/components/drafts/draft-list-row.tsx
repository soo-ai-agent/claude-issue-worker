import type { JSX } from "react";
import { Link } from "react-router-dom";

import { NoValue } from "@/components/ui/no-value";
import { StatusBadge } from "@/components/ui/status-badge";
import { issuePath } from "@/config/paths";
import { DRAFT_STATE_TEXT, DRAFT_STATE_TONE, DraftState, type DraftSummary, draftThreadPath } from "@/features/dashboard/utils/draft-threads";
import { fullTimeText, shortTimeText } from "@/utils/time";
import tableStyles from "@/components/ui/data-table.module.css";
import styles from "./draft-list.module.css";

// 대화를 여는 링크의 글. 적지 않은 상태는 「이어 하기」다
const OPEN_TEXT: Partial<Record<DraftState, string>> = {
  [DraftState.FILED]: "대화 보기",
  [DraftState.READY]: "이어서 맡기기",
};

export interface DraftListRowProps {
  readonly summary: DraftSummary;
  readonly isSelected: boolean;
  readonly onToggle: (id: string) => void;
}

/** 초안 대화 목록의 한 줄입니다. */
export function DraftListRow({ summary, isSelected, onToggle }: DraftListRowProps): JSX.Element {
  const isAnswering: boolean = summary.state === DraftState.ANSWERING;
  return (
    <tr>
      <td className={styles.check}>
        <input
          type="checkbox"
          aria-label={`${summary.label} 고르기`}
          checked={isSelected}
          disabled={isAnswering}
          title={isAnswering ? "Claude 가 답하는 중이라 지금은 지울 수 없어요" : undefined}
          onChange={(): void => onToggle(summary.id)}
        />
      </td>
      <td className={tableStyles.wrap}>
        <Link className={tableStyles.title} to={draftThreadPath(summary.id)}>{summary.label}</Link>
      </td>
      <td><StatusBadge tone={DRAFT_STATE_TONE[summary.state]} label={DRAFT_STATE_TEXT[summary.state]} /></td>
      <td>{summary.checklist === 0 ? <NoValue /> : `${summary.checklist}개`}</td>
      <td>{summary.turns}번</td>
      <td><time dateTime={summary.lastAt} title={fullTimeText(summary.lastAt)}>{shortTimeText(summary.lastAt)}</time></td>
      <td>
        <div className={tableStyles.actions}>
          {summary.issue === null ? null : <Link to={issuePath(summary.issue, "overview")}>#{summary.issue} 보기</Link>}
          <Link to={draftThreadPath(summary.id)}>{OPEN_TEXT[summary.state] ?? "이어 하기"}</Link>
        </div>
      </td>
    </tr>
  );
}
