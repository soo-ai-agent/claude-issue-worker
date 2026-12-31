import type { ReactNode, JSX } from "react";
import { Link } from "react-router";

import tableStyles from "@/components/ui/data-table.module.css";
import { NoValue } from "@/components/ui/no-value";
import { StatusBadge } from "@/components/ui/status-badge";
import { getIssuePath } from "@/config/paths";
import styles from "@/features/dashboard/components/drafts/draft-list.module.css";
import { DRAFT_STATE_TEXT, DraftState, type DraftSummary, canRemoveDraft, getDraftThreadPath } from "@/features/dashboard/utils/draft-threads";
import { StatusTone } from "@/types/status-tone";
import { getFullTimeText, getShortTimeText } from "@/utils/time";
import baseStyles from "@/components/ui/base.module.css";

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
  pickedIds: string[];
  onPick: (ids: string[]) => void;
  emptyMessage: ReactNode;
}

export function DraftTable({ drafts, pickedIds, onPick, emptyMessage }: DraftTableProps): JSX.Element {
  const removableIds: string[] = drafts.filter(canRemoveDraft).map((draft: DraftSummary): string => draft.id);
  const isAllPicked: boolean = removableIds.length > 0 && removableIds.every((id: string): boolean => pickedIds.includes(id));

  function switchAllPicks(): void {
    onPick(isAllPicked ? [] : removableIds);
  }

  function switchPick(id: string): void {
    if (pickedIds.includes(id)) {
      onPick(pickedIds.filter((pickedId: string): boolean => pickedId !== id));
    } else {
      onPick([...pickedIds, id]);
    }
  }

  return (
    <div className={tableStyles.scroll}>
      <table className={tableStyles.table} aria-label="초안 대화 목록">
        <thead>
          <tr>
            <th scope="col" className={styles.check}>
              <input type="checkbox" aria-label="보이는 대화 모두 고르기" checked={isAllPicked} disabled={removableIds.length === 0} onChange={switchAllPicks} />
            </th>
            <th scope="col">제목</th>
            <th scope="col">상태</th>
            <th scope="col">완료 기준</th>
            <th scope="col">주고받은 횟수</th>
            <th scope="col">마지막 대화</th>
            <th scope="col">
              <span className={baseStyles.srOnly}>동작</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {drafts.map(
            (draft: DraftSummary): JSX.Element => (
              <DraftRow key={draft.id} draft={draft} isPicked={pickedIds.includes(draft.id)} onToggle={(): void => switchPick(draft.id)} />
            ),
          )}
        </tbody>
      </table>
      {drafts.length === 0 ? <div className={tableStyles.empty}>{emptyMessage}</div> : <></>}
    </div>
  );
}

interface DraftRowProps {
  draft: DraftSummary;
  isPicked: boolean;
  onToggle: () => void;
}

function DraftRow({ draft, isPicked, onToggle }: DraftRowProps): JSX.Element {
  const canRemove: boolean = canRemoveDraft(draft);
  return (
    <tr>
      <td className={styles.check}>
        <input
          type="checkbox"
          aria-label={`${draft.label} 고르기`}
          checked={isPicked}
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
          {draft.issueNumber !== null ? <Link to={getIssuePath(draft.issueNumber, "overview")}>#{draft.issueNumber} 보기</Link> : <></>}
          <Link to={getDraftThreadPath(draft.id)}>{OPEN_LINK_TEXT[draft.state]}</Link>
        </div>
      </td>
    </tr>
  );
}
