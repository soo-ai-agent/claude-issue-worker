// 이슈의 「개요」 탭. 지금 하는 일, 일꾼의 마지막 보고, 코멘트 칸을 보여 준다
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";

import { getIssuePath } from "@/config/paths";
import { CommentCard } from "@/features/dashboard/components/comment-card";
import { CommentForm } from "@/features/dashboard/components/comment-form";
import styles from "@/features/dashboard/components/issue/issue-overview.module.css";
import { LiveActivity } from "@/features/dashboard/components/live-activity";
import { PersonCause, type StageState } from "@/features/dashboard/types";
import { findGuideWithReason, findPersonGuide } from "@/features/dashboard/utils/person";
import { findUnfinishedRun, getDetailStage } from "@/features/dashboard/utils/stage";
import { findRunActivity, mergeAllComments } from "@/features/dashboard/utils/work-rounds";
import { issueDetailOptions } from "@/lib/github/issue";
import type { Comment } from "@/types/github";
import type { IssueDetail } from "@/types/shared";
import { CommentStart, isReviewComment, isStopComment, isTestComment } from "@/utils/comment-kind";

const CODE_SECTION_START = "\n## 바뀐 코드\n";

// 예: "## ⚠️ 작업을 멈췄어요" 의 앞부분 "## ⚠️ "
const MARKS_AT_START = /^(?:⚠️|#|\s)+/u;

// 완료 기준을 묻는 질문에 답할 때 채울 틀. 엔진이 질문 코멘트에 적는 틀(dispatch/dispatch 의 QUESTION_COMMENT)과 같아야 한다
const ANSWER_TEMPLATE = "## 할 일\n- \n\n## 완료 기준\n- [ ] \n";

export function IssueOverviewRoute() {
  const issueNumber = Number(useParams().issueNumber);
  const { data: detail } = useQuery(issueDetailOptions(issueNumber));
  // 받는 중과 실패는 탭을 감싼 IssueLayout 이 그린다
  if (detail === undefined) {
    return null;
  }
  const comments = mergeAllComments(detail);
  const lastResult = comments.findLast((comment) =>
    comment.body.startsWith(CommentStart.WORK_REPORT),
  );
  const personTodo = findGuideWithReason(getDetailStage(detail), detail);
  const cause = personTodo?.guide.cause;
  // 닫힌 이슈와, 할 일이 그 보고를 읽으라고 하는 이슈는 보고를 펼쳐 둔다
  const isResultOpen = detail.issue.state === "closed" || cause === PersonCause.NO_CHANGE;
  return (
    <>
      <NowSection detail={detail} comments={comments} />
      {lastResult !== undefined && (
        <LastResult issueNumber={issueNumber} lastResult={lastResult} isOpen={isResultOpen} />
      )}
      <CommentForm
        issue={detail.issue}
        answerTemplate={cause === PersonCause.QUESTION ? ANSWER_TEMPLATE : undefined}
      />
    </>
  );
}

interface NowSectionProps {
  detail: IssueDetail;
  comments: Comment[];
}

// 도는 중이면 실시간 활동, 멈췄으면 멈춘 까닭. 둘 다 아니면 그릴 것이 없다
function NowSection({ detail, comments }: NowSectionProps) {
  const isClosed = detail.issue.state === "closed";
  const run = findUnfinishedRun(detail);
  const activity = findRunActivity(comments, run);
  // 실행이 도는 중이면 멈춘 것이 아니다. 「다시 돌리기」는 결과가 달릴 때까지 코멘트를 남기지 않아 실행으로 안다
  const openStop = run === null ? findOpenStop(getDetailStage(detail), comments) : undefined;
  if (run === null && openStop === undefined) {
    return null;
  }
  return (
    <>
      {/* 화면에는 안 보이는 구역 제목. 실시간 활동의 작은 제목(h4) 앞에 있어야 제목 차례가 건너뛰지 않는다 */}
      <h3 className="sr-only">지금 하는 일</h3>
      {openStop !== undefined && (
        <p className={styles.stop} role="note">
          <strong>
            {isClosed ? "닫히기 전 남은 확인 요청이 있어요." : "사람이 확인해야 할 일이 있어요."}
          </strong>{" "}
          <span className="data">{getFirstLineText(openStop)}</span>{" "}
          <Link to={getIssuePath(detail.issue.number, "activity")}>자세히 보기</Link>
        </p>
      )}
      {run !== null && <LiveActivity comment={activity ?? null} run={run} />}
    </>
  );
}

interface LastResultProps {
  issueNumber: number;
  lastResult: Comment;
  isOpen: boolean;
}

// 일꾼의 마지막 보고. 다음 행동에 꼭 필요한 글이 아니라 접어 둔다
function LastResult({ issueNumber, lastResult, isOpen }: LastResultProps) {
  const hasCode = lastResult.body.includes(CODE_SECTION_START);
  // 보고 끝의 「바뀐 코드」 는 길어서 빼고, 대신 커밋 탭으로 가는 링크를 둔다
  const shownResult = { ...lastResult, body: lastResult.body.split(CODE_SECTION_START)[0] };
  return (
    <details className={styles.result} open={isOpen}>
      <summary>일꾼의 마지막 보고</summary>
      <CommentCard comment={shownResult} />
      {hasCode && (
        <p className={styles.more}>
          <Link to={getIssuePath(issueNumber, "commits")}>바뀐 코드 보기</Link>
        </p>
      )}
    </details>
  );
}

// 멈췄다는 코멘트 가운데 아직 풀리지 않은 것. 그 뒤에 다시 착수했거나 새 결과가 나왔으면 풀린 것이다
function findOpenStop(state: StageState, comments: Comment[]): Comment | undefined {
  // 사람이 할 일이 정해졌으면 IssueLayout 이 탭 위에 따로 보여 준다
  if (findPersonGuide(state) !== null) {
    return undefined;
  }
  const lastStopIndex = comments.findLastIndex(isStopComment);
  if (lastStopIndex === -1) {
    return undefined;
  }
  const commentsAfterStop = comments.slice(lastStopIndex + 1);
  const isResolved = commentsAfterStop.some(isRestartOrResult);
  return isResolved ? undefined : comments[lastStopIndex];
}

function isRestartOrResult(comment: Comment): boolean {
  const isRestart = comment.body.startsWith(CommentStart.DISPATCH);
  const isWorkReport = comment.body.startsWith(CommentStart.WORK_REPORT);
  return isRestart || isWorkReport || isTestComment(comment) || isReviewComment(comment);
}

function getFirstLineText(comment: Comment): string {
  const firstLine = comment.body.split("\n")[0];
  return firstLine.replace(MARKS_AT_START, "");
}
