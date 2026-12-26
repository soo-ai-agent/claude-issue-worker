import type { JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { type CheckTableView, useCheckTable } from "@/features/dashboard/hooks/use-check-table";
import type { CheckRow } from "@/features/dashboard/types/check-row";
import tableStyles from "@/components/ui/data-table.module.css";

/** PR 의 머리 커밋에서 돌린 자동 검사 표입니다. */
export function CheckTable({ sha }: { readonly sha: string }): JSX.Element {
  const view: CheckTableView = useCheckTable(sha);
  if (view.status === "pending") {
    return <QueryLoading />;
  }
  if (view.status === "error") {
    return <QueryErrorNotice error={view.error} />;
  }
  if (view.rows.length === 0) {
    return <EmptyState compact title="이 커밋에서 돌린 검사가 없어요." />;
  }
  return (
    <div className={tableStyles.scroll}>
      <table className={tableStyles.table}>
        <thead>
          <tr>
            <th scope="col">검사</th>
            <th scope="col">상태</th>
          </tr>
        </thead>
        <tbody>
          {view.rows.map((row: CheckRow): JSX.Element => (
            <tr key={`${row.check.id}-${row.check.name}`}>
              <td><a className={tableStyles.title} href={row.check.html_url || undefined}>{row.check.name}</a></td>
              <td><StatusBadge tone={row.status.tone} label={row.status.label} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
