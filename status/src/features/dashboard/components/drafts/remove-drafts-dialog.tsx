import type { JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { DraftSummary } from "@/features/dashboard/utils/draft-threads";
import styles from "./draft-list.module.css";

export interface RemoveDraftsDialogProps {
  readonly drafts: readonly DraftSummary[];
  readonly isRemoving: boolean;
  readonly error: Error | null;
  readonly onConfirm: () => void;
  readonly onClose: () => void;
}

/** 고른 초안 대화를 지우기 전에 확인받습니다. 실패하면 창을 남기고 까닭을 보여 줘요. */
export function RemoveDraftsDialog({ drafts, isRemoving, error, onConfirm, onClose }: RemoveDraftsDialogProps): JSX.Element {
  return (
    <ConfirmDialog title={`대화 ${drafts.length}개를 지울까요?`} confirmLabel="지우기" isPending={isRemoving} onConfirm={onConfirm} onClose={onClose}>
      <ul className={styles.pickedList}>
        {drafts.map((summary: DraftSummary): JSX.Element => <li key={summary.id}>{summary.label}</li>)}
      </ul>
      <p>대화 기록만 지워요. 이 대화로 만든 이슈는 그대로 남아요.</p>
      {error === null ? null : <QueryErrorNotice error={error} />}
    </ConfirmDialog>
  );
}
