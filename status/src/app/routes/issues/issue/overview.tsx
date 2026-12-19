import type { JSX } from "react";
import { useOutletContext } from "react-router-dom";

import { CommentForm } from "@/features/dashboard/components/comment-form";
import { LatestActivity } from "@/features/dashboard/components/latest-activity";
import { StageFlow } from "@/features/dashboard/components/stage-flow";
import type { StageState } from "@/features/dashboard/types/stage";
import { doneChecklist } from "@/features/dashboard/utils/checklist";
import { stageOfDetail } from "@/features/dashboard/utils/stage";
import { commentsOfIssueAndPullRequest, isActivityComment, roundsByStage } from "@/features/dashboard/utils/work-rounds";
import type { IssueDetail } from "@/types/dashboard";
import type { Comment } from "@/types/github";
import styles from "@styles/app/routes/issues/issue/overview.module.css";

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
  const comments: Comment[] = commentsOfIssueAndPullRequest(detail);
  return (
    <section>
      <StageFlow state={state} rounds={roundsByStage(comments)} />
      <LatestActivity comment={comments.findLast(isActivityComment)} />
      <h3 className={styles.heading}>완료 기준</h3>
      {checklist.length === 0 ? <p className={styles.empty}>이슈 본문에 완료 기준이 없어요.</p> : null}
      <ul className={styles.checklist}>
        {checklist.map((item: string) => <li key={item}>{item}</li>)}
      </ul>
      <CommentForm issue={detail.issue} />
    </section>
  );
}
