import type { JSX } from "react";
import { Link } from "react-router-dom";

import { Section } from "@/components/ui/section";
import { RoleKey } from "@/config/engine";
import { LOGS_PATH } from "@/config/paths";
import { DispatchRunRow } from "@/features/dashboard/components/automation/dispatch-run-row";
import type { WorkflowRun } from "@/types/github/workflow-run";
import tableStyles from "@/components/ui/data-table.module.css";

/** 최근 착수 실행의 표입니다. */
export function DispatchRuns({ runs }: { readonly runs: readonly WorkflowRun[] }): JSX.Element {
  return (
    <Section
      title="최근 착수 실행"
      actions={<Link to={`${LOGS_PATH}?role=${RoleKey.DISPATCH}`}>착수 기록 모두 보기</Link>}
      card={false}
    >
      <div className={tableStyles.scroll}>
        <table className={tableStyles.table} aria-label="최근 착수 실행">
          <thead>
            <tr>
              <th scope="col">시작한 때</th>
              <th scope="col">상태</th>
              <th scope="col"><span className="sr-only">동작</span></th>
            </tr>
          </thead>
          <tbody>
            {runs.map((run: WorkflowRun): JSX.Element => <DispatchRunRow key={run.id} run={run} />)}
          </tbody>
        </table>
        {runs.length === 0
          ? (
            <div className={tableStyles.empty}>
              <p>최근 실행 가운데 착수 실행이 없어요.</p>
            </div>
          )
          : null}
      </div>
    </Section>
  );
}
