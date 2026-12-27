import { useState } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { Button } from "@/components/ui/button";
import { NEW_ISSUE_PATH } from "@/config/paths";
import { DraftListRow } from "@/features/dashboard/components/drafts/draft-list-row";
import { RemoveDraftsDialog } from "@/features/dashboard/components/drafts/remove-drafts-dialog";
import { useDraftList } from "@/features/dashboard/hooks/use-draft-list";
import { DraftFilter } from "@/features/dashboard/utils/draft-threads";
import tableStyles from "@/components/ui/data-table.module.css";
import styles from "./draft-list.module.css";

const FILTER_TEXT: Record<DraftFilter, string> = {
  [DraftFilter.OPEN]: "아직 안 맡김",
  [DraftFilter.HAS_ISSUE]: "이슈로 만듦",
  [DraftFilter.ALL]: "전체",
};

const EMPTY_FILTER_TEXT: Record<DraftFilter, string> = {
  [DraftFilter.OPEN]: "아직 안 맡긴 대화가 없어요.",
  [DraftFilter.HAS_ISSUE]: "아직 이슈로 만든 대화가 없어요.",
  [DraftFilter.ALL]: "대화가 없어요.",
};

export function DraftList() {
  const view = useDraftList();
  const [isConfirming, setIsConfirming] = useState(false);
  if (view.status === "pending") {
    return <QueryLoading />;
  }
  if (view.status === "error") {
    return <QueryErrorNotice error={view.error} />;
  }

  const closeConfirm: () => void = () => {
    setIsConfirming(false);
    view.clearRemoveError();
  };
  const removePicked: () => void = () => view.removePicked(() => setIsConfirming(false));

  return (
    <>
      <RefetchFailure isRefetchError={view.isRefetchError} />
      <div className={styles.toolbar}>
        <div className={styles.filters} role="group" aria-label="대화 상태로 거르기">
          {view.filterCounts.map((option) => (
            <Button
              key={option.filter}
              aria-pressed={view.filter === option.filter}
              onClick={() => view.changeFilter(option.filter)}
            >
              {FILTER_TEXT[option.filter]} <span className={styles.count}>{option.count}</span>
            </Button>
          ))}
        </div>
        <div className={styles.bulk}>
          {view.pickedDrafts.length === 0 ? null : (
            <span className={styles.hint}>{view.pickedDrafts.length}개 골랐어요</span>
          )}
          <Button
            data-variant="danger"
            disabled={view.pickedDrafts.length === 0}
            onClick={() => setIsConfirming(true)}
          >
            고른 대화 지우기
          </Button>
        </div>
      </div>
      {view.removeError !== null && !isConfirming ? (
        <QueryErrorNotice error={view.removeError} />
      ) : null}
      <div className={tableStyles.scroll}>
        <table className={tableStyles.table} aria-label="초안 대화 목록">
          <thead>
            <tr>
              <th scope="col" className={styles.check}>
                <input
                  type="checkbox"
                  aria-label="보이는 대화 모두 고르기"
                  checked={view.isAllPicked}
                  disabled={!view.canPickAll}
                  onChange={view.toggleAll}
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
            {view.shownDrafts.map((summary) => (
              <DraftListRow
                key={summary.id}
                summary={summary}
                isSelected={view.selectedIds.has(summary.id)}
                onToggle={view.toggle}
              />
            ))}
          </tbody>
        </table>
        {view.shownDrafts.length === 0 ? (
          <div className={tableStyles.empty}>
            {view.hasNoDrafts ? (
              <>
                <p>아직 초안 대화가 없어요.</p>
                <p>
                  <Link to={NEW_ISSUE_PATH}>새 이슈 맡기기</Link>
                </p>
              </>
            ) : (
              <p>{EMPTY_FILTER_TEXT[view.filter]}</p>
            )}
          </div>
        ) : null}
      </div>
      {isConfirming ? (
        <RemoveDraftsDialog
          drafts={view.pickedDrafts}
          isRemoving={view.isRemoving}
          error={view.removeError}
          onConfirm={removePicked}
          onClose={closeConfirm}
        />
      ) : null}
    </>
  );
}
