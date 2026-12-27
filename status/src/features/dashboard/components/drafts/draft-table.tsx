// 초안 대화의 표. 줄마다 고르는 칸이 있고, 맨 위 칸은 보이는 대화를 모두 고르거나 푼다
import type { ReactNode } from "react";
import { Link } from "react-router-dom";

import tableStyles from "@/components/ui/data-table.module.css";
import { NoValue } from "@/components/ui/no-value";
import { StatusBadge } from "@/components/ui/status-badge";
import { getIssuePath } from "@/config/paths";
import styles from "@/features/dashboard/components/drafts/draft-list.module.css";
import {
  DRAFT_STATE_TEXT,
  DraftState,
  type DraftSummary,
  canRemoveDraft,
  getDraftThreadPath,
} from "@/features/dashboard/utils/draft-threads";
import { StatusTone } from "@/types/shared";
import { getFullTimeText, getShortTimeText } from "@/utils/time";

const DRAFT_STATE_TONE: Record<DraftState, StatusTone> = {
  [DraftState.ANSWERING]: StatusTone.RUNNING,
  [DraftState.STOPPED]: StatusTone.FAILED,
  [DraftState.ASKING]: StatusTone.WAITING,
  [DraftState.READY]: StatusTone.OK,
  [DraftState.HAS_ISSUE]: StatusTone.DONE,
};

const OPEN_LINK_TEXT: Record<DraftState, string> = {
  [DraftState.ANSWERING]: "이어 하기",
  [DraftState.STOPPED]: "이어 하기",
  [DraftState.ASKING]: "이어 하기",
  [DraftState.READY]: "이어서 맡기기",
  [DraftState.HAS_ISSUE]: "대화 보기",
};

interface DraftTableProps {
  drafts: DraftSummary[];
  selectedIds: string[];
  onSelect: (ids: string[]) => void;
  emptyMessage: ReactNode;
}

export function DraftTable({ drafts, selectedIds, onSelect, emptyMessage }: DraftTableProps) {
  const removableIds = drafts.filter(canRemoveDraft).map((draft) => draft.id);
  const isAllSelected =
    removableIds.length > 0 && removableIds.every((id) => selectedIds.includes(id));

  function toggleAll() {
    onSelect(isAllSelected ? [] : removableIds);
  }

  function toggle(id: string) {
    if (selectedIds.includes(id)) {
      onSelect(selectedIds.filter((selectedId) => selectedId !== id));
    } else {
      onSelect([...selectedIds, id]);
    }
  }

  return (
    <div className={tableStyles.scroll}>
      <table className={tableStyles.table} aria-label="초안 대화 목록">
        <thead>
          <tr>
            <th scope="col" className={styles.check}>
              <input
                type="checkbox"
                aria-label="보이는 대화 모두 고르기"
                checked={isAllSelected}
                disabled={removableIds.length === 0}
                onChange={toggleAll}
              />
            </th>
            <th scope="col">제목</th>
            <th scope="col">상태</th>
            <th scope="col">완료 기준</th>
            <th scope="col">주고받은 횟수</th>
            <th scope="col">마지막 대화</th>
            <th scope="col">
              <span className="sr-only">동작</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {drafts.map((draft) => (
            <DraftRow
              key={draft.id}
              draft={draft}
              isSelected={selectedIds.includes(draft.id)}
              onToggle={() => toggle(draft.id)}
            />
          ))}
        </tbody>
      </table>
      {drafts.length === 0 && <div className={tableStyles.empty}>{emptyMessage}</div>}
    </div>
  );
}

interface DraftRowProps {
  draft: DraftSummary;
  isSelected: boolean;
  onToggle: () => void;
}

function DraftRow({ draft, isSelected, onToggle }: DraftRowProps) {
  const canRemove = canRemoveDraft(draft);
  return (
    <tr>
      <td className={styles.check}>
        <input
          type="checkbox"
          aria-label={`${draft.label} 고르기`}
          checked={isSelected}
          disabled={!canRemove}
          title={canRemove ? undefined : "Claude 가 답하는 중이라 지금은 지울 수 없어요"}
          onChange={onToggle}
        />
      </td>
      <td className={tableStyles.wrap}>
        <Link className={tableStyles.title} to={getDraftThreadPath(draft.id)}>
          {draft.label}
        </Link>
      </td>
      <td>
        <StatusBadge tone={DRAFT_STATE_TONE[draft.state]} label={DRAFT_STATE_TEXT[draft.state]} />
      </td>
      <td>{draft.checklistCount === 0 ? <NoValue /> : `${draft.checklistCount}개`}</td>
      <td>{draft.turnCount}번</td>
      <td>
        <time dateTime={draft.lastAt} title={getFullTimeText(draft.lastAt)}>
          {getShortTimeText(draft.lastAt)}
        </time>
      </td>
      <td>
        <div className={tableStyles.actions}>
          {draft.issueNumber !== null && (
            <Link to={getIssuePath(draft.issueNumber, "overview")}>#{draft.issueNumber} 보기</Link>
          )}
          <Link to={getDraftThreadPath(draft.id)}>{OPEN_LINK_TEXT[draft.state]}</Link>
        </div>
      </td>
    </tr>
  );
}
