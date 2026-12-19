import type { JSX } from "react";
import { useOutletContext } from "react-router-dom";

import { MarkdownView } from "@/components/ui/markdown";
import { CommentForm } from "@/features/dashboard/components/comment-form";
import { CommentList } from "@/features/dashboard/components/comment-list";
import { DetailSection } from "@/features/dashboard/components/detail-section";
import { EmptyState } from "@/features/dashboard/components/empty-state";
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
    <>
      <DetailSection title="진행 상황" description="이슈가 지나는 단계 중 지금 어디에 있는지 보여 줘요.">
        <StageFlow state={state} rounds={roundsByStage(comments)} />
        <LiveActivity comment={activityOfRun(comments, run)} run={run} label={run === null ? "마지막 활동" : "활동"} />
      </DetailSection>
      <DetailSection title="이슈 본문" description="사람이 Claude 에게 맡긴 일이에요. 고치려면 고치기 탭을 쓰세요.">
        {(detail.issue.body ?? "").trim() === ""
          ? <EmptyState text="본문이 없어요." next="고치기 탭에서 목표와 완료 기준을 적어 주면 Claude 가 더 정확히 일해요." />
          : <div className={styles.body}><MarkdownView text={detail.issue.body ?? ""} /></div>}
      </DetailSection>
      <DetailSection title="완료 기준" description="이 조건을 모두 채우면 일이 끝난 거예요. 테스터가 하나씩 확인해요.">
        {checklist.length === 0
          ? <EmptyState text="완료 기준이 없어요." next="본문에 '## 완료 기준' 절을 두고 '- ' 목록으로 적어 주세요." />
          : (
            <ul className={styles.checklist}>
              {checklist.map((item: string) => <li key={item}><MarkdownView text={item} /></li>)}
            </ul>
          )}
      </DetailSection>
      <DetailSection title="마지막 실행 결과" description="Claude 가 마지막으로 일을 마치고 남긴 보고예요.">
        <CommentList
          comments={result === undefined ? [] : [result]}
          emptyText="아직 실행 결과 보고가 없어요."
          emptyNext="일꾼이 한 차례 일을 마치면 한 일, 바뀐 파일, 못 한 것을 정리해 남겨요."
        />
      </DetailSection>
      <CommentForm issue={detail.issue} />
    </>
  );
}
