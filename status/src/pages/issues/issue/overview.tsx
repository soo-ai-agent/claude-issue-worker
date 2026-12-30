// 이슈의 「개요」 탭. 지금 어느 단계인지, 마지막 실행 결과, 코멘트 칸을 보여 준다
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";

import { Section } from "@/components/ui/section";
import { getIssuePath } from "@/config/paths";
import { CommentForm } from "@/features/dashboard/components/comment-form";
import { CommentList } from "@/features/dashboard/components/comment-list";
import styles from "@/features/dashboard/components/issue/issue-overview.module.css";
import { LiveActivity } from "@/features/dashboard/components/live-activity";
import { StageFlow } from "@/features/dashboard/components/stage-flow";
import { PersonCause, type StageState } from "@/features/dashboard/types";
import { findGuideWithReason, findPersonGuide } from "@/features/dashboard/utils/person";
import { findUnfinishedRun, getDetailStage } from "@/features/dashboard/utils/stage";
import {
  countRoundsByStage,
  findRunActivity,
  mergeAllComments,
} from "@/features/dashboard/utils/work-rounds";
import { issueDetailOptions } from "@/lib/github/issue";
import type { Comment } from "@/types/github";
import type { IssueDetail } from "@/types/shared";
import { isStopComment, CommentStart } from "@/utils/comment-kind";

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
  const isQuestionAsked = personTodo?.guide.cause === PersonCause.QUESTION;
  return (
    <>
      <ProgressSection detail={detail} comments={comments} lastResult={lastResult} />
      <ResultSection detail={detail} lastResult={lastResult} />
      <CommentForm
        issue={detail.issue}
        answerTemplate={isQuestionAsked ? ANSWER_TEMPLATE : undefined}
      />
    </>
  );
}

interface ProgressSectionProps {
  detail: IssueDetail;
  comments: Comment[];
  lastResult: Comment | undefined;
}

// 단계 그림과, 도는 중이면 실시간 활동, 멈췄으면 멈춘 까닭
function ProgressSection({ detail, comments, lastResult }: ProgressSectionProps) {
  const isClosed = detail.issue.state === "closed";
  const activityPath = getIssuePath(detail.issue.number, "activity");
  const state = getDetailStage(detail);
  const run = findUnfinishedRun(detail);
  const activity = findRunActivity(comments, run);
  const openStop = findOpenStop(state, comments, lastResult);
  const canOpenLastActivity = run === null && activity !== undefined && openStop === undefined;
  return (
    <Section card={false} divided title="진행 상황">
      <StageFlow
        state={state}
        cause={findGuideWithReason(state, detail)?.guide.cause}
        rounds={countRoundsByStage(comments)}
      />
      {openStop !== undefined && (
        <p className={styles.stop} role="note">
          <strong>
            {isClosed ? "닫히기 전 남은 확인 요청이 있어요." : "사람이 확인해야 할 일이 있어요."}
          </strong>{" "}
          <span className="data">{getFirstLineText(openStop)}</span>{" "}
          <Link to={activityPath}>자세히 보기</Link>
        </p>
      )}
      {run !== null && <LiveActivity comment={activity ?? null} run={run} />}
      {canOpenLastActivity && (
        <p className={styles.more}>
          <Link to={activityPath}>마지막 활동 보기</Link>
        </p>
      )}
    </Section>
  );
}

interface ResultSectionProps {
  detail: IssueDetail;
  lastResult: Comment | undefined;
}

function ResultSection({ detail, lastResult }: ResultSectionProps) {
  const isClosed = detail.issue.state === "closed";
  const hasCode = lastResult !== undefined && lastResult.body.includes(CODE_SECTION_START);
  // 보고 끝의 「바뀐 코드」 는 길어서 빼고, 대신 커밋 탭으로 가는 링크를 둔다
  const shownResults =
    lastResult === undefined
      ? []
      : [{ ...lastResult, body: lastResult.body.split(CODE_SECTION_START)[0] }];
  return (
    <Section card={false} divided title="마지막 실행 결과">
      <CommentList
        comments={shownResults}
        compactEmpty
        emptyTitle={
          isClosed ? "실행 결과 보고 없이 닫힌 이슈예요." : "아직 실행 결과 보고가 없어요."
        }
        emptyDescription={isClosed ? undefined : "일꾼이 일을 마치면 보고를 남겨요."}
      />
      {hasCode && (
        <p className={styles.more}>
          <Link to={getIssuePath(detail.issue.number, "commits")}>바뀐 코드 보기</Link>
        </p>
      )}
    </Section>
  );
}

// 멈췄다는 코멘트 가운데 아직 풀리지 않은 것. 그 뒤에 새 결과가 나왔으면 풀린 것이다
function findOpenStop(
  state: StageState,
  comments: Comment[],
  lastResult: Comment | undefined,
): Comment | undefined {
  // 사람이 할 일이 정해졌으면 IssueLayout 이 탭 위에 따로 보여 준다
  if (findPersonGuide(state) !== null) {
    return undefined;
  }
  const lastStop = comments.findLast(isStopComment);
  if (lastStop === undefined || lastResult === undefined) {
    return lastStop;
  }
  return lastStop.created_at > lastResult.created_at ? lastStop : undefined;
}

function getFirstLineText(comment: Comment): string {
  const firstLine = comment.body.split("\n")[0];
  return firstLine.replace(MARKS_AT_START, "");
}
