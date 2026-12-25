import type { JSX } from "react";
import { Link, useOutletContext } from "react-router-dom";

import { Section } from "@/components/ui/section";
import { issuePath } from "@/config/dashboard";
import { CommentForm } from "@/features/dashboard/components/comment-form";
import { CommentList } from "@/features/dashboard/components/comment-list";
import { LiveActivity } from "@/features/dashboard/components/live-activity";
import { StageFlow } from "@/features/dashboard/components/stage-flow";
import type { StageState } from "@/features/dashboard/types/stage";
import { RESULT_START, personGuide } from "@/features/dashboard/utils/person";
import { stageOfDetail, unfinishedRunOfDetail } from "@/features/dashboard/utils/stage";
import {
  activityOfRun, commentsOfIssueAndPullRequest, isStopComment, roundsByStage,
} from "@/features/dashboard/utils/work-rounds";
import type { IssueDetail } from "@/types/dashboard";
import type { Comment, WorkflowRun } from "@/types/github";
import styles from "@styles/app/routes/issues/issue/overview.module.css";

// 일꾼 보고 끝의 「바뀐 코드」 절(커밋별 diff)은 커밋 탭이 보여 주므로 개요에서는 그 앞까지만 그린다. logs.ts 와 같은 절 제목
const CODE_SECTION_START: string = "\n## 바뀐 코드\n";

/** 멈춤 알림의 첫 줄에서 머리 표시(⚠️, #)를 떼어 한 줄로 돌려줍니다. */
function firstLineOfStop(comment: Comment): string {
  return (comment.body.split("\n")[0] ?? "").replace(/^(?:⚠️|#|\s)+/u, "");
}

export function IssueOverviewRoute(): JSX.Element {
  const detail: IssueDetail = useOutletContext<IssueDetail>();
  const state: StageState = stageOfDetail(detail);
  const run: WorkflowRun | null = unfinishedRunOfDetail(detail);
  const comments: Comment[] = commentsOfIssueAndPullRequest(detail);
  const result: Comment | undefined = comments.findLast((comment: Comment) => comment.body.startsWith(RESULT_START));
  const shownResult: Comment | undefined = result === undefined
    ? undefined
    : { ...result, body: result.body.split(CODE_SECTION_START)[0] };
  const isClosed: boolean = detail.issue.state === "closed";
  const activity: Comment | undefined = activityOfRun(comments, run);
  // 마지막 실행 결과보다 나중에 남은 멈춤 알림만 아직 사람이 볼 일로 친다
  // 사람이 할 일이 있는 이슈는 머리의 카드(issue-layout)가 무슨 일 / 왜 / 할 일을 이미 보여 주므로 여기서는 뺀다
  const stop: Comment | undefined = personGuide(state) === null ? comments.findLast(isStopComment) : undefined;
  const openStop: Comment | undefined = stop !== undefined && (result === undefined || stop.created_at > result.created_at)
    ? stop
    : undefined;
  const activityPath: string = issuePath(detail.issue.number, "activity");
  return (
    <>
      <Section card={false} divided title="진행 상황">
        <StageFlow state={state} rounds={roundsByStage(comments)} />
        {openStop === undefined
          ? null
          : (
            <p className={styles.stop} role="note">
              <strong>{isClosed ? "닫히기 전 남은 확인 요청이 있어요." : "사람이 확인해야 할 일이 있어요."}</strong>{" "}
              <span className="data">{firstLineOfStop(openStop)}</span>{" "}
              <Link to={activityPath}>자세히 보기</Link>
            </p>
          )}
        {/* 도는 동안만 실시간 로그를 둔다. 끝난 로그는 활동 탭에 그대로 남아 있다 */}
        {run !== null
          ? <LiveActivity comment={activity} run={run} />
          : activity === undefined || openStop !== undefined
            ? null
            : <p className={styles.more}><Link to={activityPath}>마지막 활동 보기</Link></p>}
      </Section>
      <Section card={false} divided title="마지막 실행 결과">
        <CommentList
          comments={shownResult === undefined ? [] : [shownResult]}
          compactEmpty
          emptyTitle={isClosed ? "실행 결과 보고 없이 닫힌 이슈예요." : "아직 실행 결과 보고가 없어요."}
          emptyDescription={isClosed ? undefined : "일꾼이 일을 마치면 보고를 남겨요."}
        />
        {result !== undefined && result.body.includes(CODE_SECTION_START)
          ? <p className={styles.more}><Link to={issuePath(detail.issue.number, "commits")}>바뀐 코드 보기</Link></p>
          : null}
      </Section>
      <CommentForm issue={detail.issue} />
    </>
  );
}
