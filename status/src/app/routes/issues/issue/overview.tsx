import type { JSX } from "react";
import { useOutletContext } from "react-router-dom";

import { MarkdownView } from "@/components/ui/markdown";
import { CommentForm } from "@/features/dashboard/components/comment-form";
import { CommentList } from "@/features/dashboard/components/comment-list";
import { LiveActivity } from "@/features/dashboard/components/live-activity";
import { StageFlow } from "@/features/dashboard/components/stage-flow";
import type { StageState } from "@/features/dashboard/types/stage";
import { doneChecklist } from "@/features/dashboard/utils/checklist";
import { stageOfDetail, unfinishedRunOfDetail } from "@/features/dashboard/utils/stage";
import {
  activityOfRun, commentsOfIssueAndPullRequest, isPersonComment, roundsByStage,
} from "@/features/dashboard/utils/work-rounds";
import type { IssueDetail } from "@/types/dashboard";
import type { Comment, WorkflowRun } from "@/types/github";
import styles from "@styles/app/routes/issues/issue/overview.module.css";

const RESULT_START: string = "🤖 Claude 실행 결과";

/** 엔진처럼 본문을 먼저 보고, 없으면 사람이 코멘트로 단 완료 기준을 최신 것부터 봅니다. */
function checklistOfIssue(detail: IssueDetail): string[] {
  const fromBody: string[] = doneChecklist(detail.issue.body ?? "");
  if (fromBody.length > 0) {
    return fromBody;
  }
  for (const comment of detail.comments.toReversed()) {
    const fromComment: string[] = isPersonComment(comment) ? doneChecklist(comment.body) : [];
    if (fromComment.length > 0) {
      return fromComment;
    }
  }
  return [];
}

export function IssueOverviewRoute(): JSX.Element {
  const detail: IssueDetail = useOutletContext<IssueDetail>();
  const state: StageState = stageOfDetail(detail);
  const run: WorkflowRun | null = unfinishedRunOfDetail(detail);
  const checklist: string[] = checklistOfIssue(detail);
  const comments: Comment[] = commentsOfIssueAndPullRequest(detail);
  const result: Comment | undefined = comments.findLast((comment: Comment) => comment.body.startsWith(RESULT_START));
  return (
    <section>
      <StageFlow state={state} rounds={roundsByStage(comments)} />
      <LiveActivity comment={activityOfRun(comments, run)} run={run} />
      <h3 className={styles.heading}>이슈 본문</h3>
      {(detail.issue.body ?? "").trim() === ""
        ? <p className={styles.empty}>본문이 없어요.</p>
        : <div className={styles.body}><MarkdownView text={detail.issue.body ?? ""} /></div>}
      <h3 className={styles.heading}>완료 기준</h3>
      {checklist.length === 0 ? <p className={styles.empty}>이슈 본문이나 코멘트에 완료 기준이 없어요.</p> : null}
      <ul className={styles.checklist}>
        {checklist.map((item: string) => <li key={item}>{item}</li>)}
      </ul>
      <h3 className={styles.heading}>마지막 실행 결과</h3>
      <CommentList comments={result === undefined ? [] : [result]} emptyText="아직 실행 결과 보고가 없어요." />
      <CommentForm issue={detail.issue} />
    </section>
  );
}
