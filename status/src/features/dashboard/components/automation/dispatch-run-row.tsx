import type { JSX } from "react";

import { StatusBadge } from "@/components/ui/status-badge";
import type { WorkflowRun } from "@/types/github/workflow-run";
import { type RunStatus, getRunStatus } from "@/utils/run-status";
import { getFullTimeText, getShortTimeText } from "@/utils/time";
import tableStyles from "@/components/ui/data-table.module.css";

export function DispatchRunRow({ run }: { readonly run: WorkflowRun }): JSX.Element {
  const status: RunStatus = getRunStatus(run);
  return (
    <tr>
      <td>
        <time dateTime={run.run_started_at} title={getFullTimeText(run.run_started_at)}>{getShortTimeText(run.run_started_at)}</time>
      </td>
      <td><StatusBadge tone={status.tone} label={status.label} /></td>
      <td>
        <div className={tableStyles.actions}>
          <a href={run.html_url} target="_blank" rel="noopener noreferrer">GitHub 에서 보기<span className="sr-only"> (새 탭)</span></a>
        </div>
      </td>
    </tr>
  );
}
