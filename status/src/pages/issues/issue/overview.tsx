import type { JSX } from "react";
import { Link, useOutletContext } from "react-router";

import { getIssuePath } from "@/config/paths";
import { CommentCard } from "@/features/dashboard/components/comment-card";
import { CommentForm } from "@/features/dashboard/components/comment-form";
import styles from "@/features/dashboard/components/issue/issue-overview.module.css";
import { LiveActivity } from "@/features/dashboard/components/live-activity";
import { PersonCause } from "@/features/dashboard/types/person-cause";
import type { StageState } from "@/features/dashboard/types/stage-state";
import { findUnfinishedRun, getPullRequestNumbers } from "@/features/dashboard/utils/issue-runs";
import { findGuideWithReason, findPersonGuide, type PersonGuideWithReason } from "@/features/dashboard/utils/person";
import { getDetailStage } from "@/features/dashboard/utils/stage";
import { findRunActivity, mergeAllComments } from "@/features/dashboard/utils/work-rounds";
import type { Comment } from "@/types/github/comment";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { IssueDetail } from "@/types/issue-detail";
import { CommentStart, isRestartOrVerdict, isStopComment } from "@/utils/comment-kind";
import baseStyles from "@/components/ui/base.module.css";

const CODE_SECTION_START: string = "\n## 바뀐 코드\n";

// 예: "## ⚠️ 작업을 멈췄어요" 의 앞부분 "## ⚠️ "
const MARKS_AT_START: RegExp = /^(?:⚠️|#|\s)+/u;

// 엔진이 질문 코멘트에 적는 틀(dispatch/dispatch 의 QUESTION_COMMENT)과 같아야 한다
const ANSWER_TEMPLATE: string = "## 할 일\n- \n\n## 완료 기준\n- [ ] \n";

export function IssueOverviewRoute(): JSX.Element {
  const detail: IssueDetail = useOutletContext<IssueDetail>();
  const comments: Comment[] = mergeAllComments(detail);
  const lastResult: Comment | undefined = comments.findLast((comment: Comment): boolean => comment.body.startsWith(CommentStart.WORK_REPORT));
  const personTodo: PersonGuideWithReason | null = findGuideWithReason(getDetailStage(detail), detail);
  const cause: PersonCause | undefined = personTodo?.guide.cause;
  const isResultOpen: boolean = detail.issue.state === "closed" || cause === PersonCause.NO_CHANGE;
  return (
    <>
      <NowSection detail={detail} comments={comments} />
      {lastResult !== undefined ? <LastResult issueNumber={detail.issue.number} lastResult={lastResult} isOpen={isResultOpen} /> : <></>}
      <CommentForm issue={detail.issue} answerTemplate={cause === PersonCause.QUESTION ? ANSWER_TEMPLATE : undefined} />
    </>
  );
}

interface NowSectionProps {
  detail: IssueDetail;
  comments: Comment[];
}

function NowSection({ detail, comments }: NowSectionProps): JSX.Element {
  const isClosed: boolean = detail.issue.state === "closed";
  const prNumbers: number[] = getPullRequestNumbers(detail.pullRequest);
  const run: WorkflowRun | null = findUnfinishedRun(detail.runs, detail.issue.number, prNumbers);
  const activity: Comment | undefined = findRunActivity(comments, run);
  // 「다시 돌리기」는 결과가 달릴 때까지 코멘트를 남기지 않아 실행으로 안다
  const openStop: Comment | undefined = run === null ? findOpenStop(getDetailStage(detail), comments) : undefined;
  if (run === null && openStop === undefined) {
    return <></>;
  }
  return (
    <>
      <h3 className={baseStyles.srOnly}>지금 하는 일</h3>
      {openStop !== undefined ? (
        <p className={styles.stop} role="note">
          <strong>{isClosed ? "닫히기 전 남은 확인 요청이 있어요." : "사람이 확인해야 할 일이 있어요."}</strong> <span className={baseStyles.data}>{getFirstLineText(openStop)}</span>{" "}
          <Link to={getIssuePath(detail.issue.number, "activity")}>자세히 보기</Link>
        </p>
      ) : (
        <></>
      )}
      {run !== null ? <LiveActivity comment={activity ?? null} run={run} /> : <></>}
    </>
  );
}

interface LastResultProps {
  issueNumber: number;
  lastResult: Comment;
  isOpen: boolean;
}

function LastResult({ issueNumber, lastResult, isOpen }: LastResultProps): JSX.Element {
  const hasCode: boolean = lastResult.body.includes(CODE_SECTION_START);
  const shownResult = { ...lastResult, body: lastResult.body.split(CODE_SECTION_START)[0] };
  return (
    <details className={styles.result} open={isOpen}>
      <summary>일꾼의 마지막 보고</summary>
      <CommentCard comment={shownResult} />
      {hasCode ? (
        <p className={styles.more}>
          <Link to={getIssuePath(issueNumber, "commits")}>바뀐 코드 보기</Link>
        </p>
      ) : (
        <></>
      )}
    </details>
  );
}

function findOpenStop(state: StageState, comments: readonly Comment[]): Comment | undefined {
  if (findPersonGuide(state) !== null) {
    return undefined;
  }
  const lastStopIndex: number = comments.findLastIndex(isStopComment);
  if (lastStopIndex === -1) {
    return undefined;
  }
  const commentsAfterStop: Comment[] = comments.slice(lastStopIndex + 1);
  const isResolved: boolean = commentsAfterStop.some(isRestartOrResult);
  return isResolved ? undefined : comments[lastStopIndex];
}

function isRestartOrResult(comment: Comment): boolean {
  return isRestartOrVerdict(comment) || comment.body.startsWith(CommentStart.WORK_REPORT);
}

function getFirstLineText(comment: Comment): string {
  const firstLine: string = comment.body.split("\n")[0];
  return firstLine.replace(MARKS_AT_START, "");
}
