import type { JSX } from "react";
import { useOutletContext } from "react-router-dom";

import { StageFlow } from "@/features/dashboard/components/stage-flow";
import type { StageState } from "@/features/dashboard/types/stage";
import { doneChecklist } from "@/features/dashboard/utils/checklist";
import { stageOfDetail, stageSentence } from "@/features/dashboard/utils/stage";
import type { IssueDetail } from "@/types/dashboard";

function checklistOfBody(body: string | null): string[] {
  if (body === null) {
    return [];
  }
  return doneChecklist(body);
}

export function IssueOverviewRoute(): JSX.Element {
  const detail: IssueDetail = useOutletContext<IssueDetail>();
  const state: StageState = stageOfDetail(detail);
  const checklist: string[] = checklistOfBody(detail.issue.body);
  return (
    <section>
      <StageFlow state={state} />
      <p>{stageSentence(state)}</p>
      {detail.pullRequest === null ? null : <p><a href={detail.pullRequest.html_url}>PR #{detail.pullRequest.number}</a></p>}
      <h3>완료 기준</h3>
      {checklist.length === 0 ? <p>이슈 본문에 완료 기준이 없어요.</p> : null}
      <ul>
        {checklist.map((item: string) => <li key={item}>{item}</li>)}
      </ul>
    </section>
  );
}
