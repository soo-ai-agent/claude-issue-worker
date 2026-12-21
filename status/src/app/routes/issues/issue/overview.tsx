import type { JSX } from "react";
import { Link, useOutletContext } from "react-router-dom";

import { EmptyState } from "@/components/ui/empty-state";
import { MarkdownView } from "@/components/ui/markdown";
import { Section } from "@/components/ui/section";
import { issuePath } from "@/config/dashboard";
import { CommentForm } from "@/features/dashboard/components/comment-form";
import { CommentList } from "@/features/dashboard/components/comment-list";
import { LiveActivity } from "@/features/dashboard/components/live-activity";
import { StageFlow } from "@/features/dashboard/components/stage-flow";
import type { StageState } from "@/features/dashboard/types/stage";
import { doneChecklist } from "@/features/dashboard/utils/checklist";
import { stageOfDetail, unfinishedRunOfDetail } from "@/features/dashboard/utils/stage";
import {
  activityOfRun, commentsOfIssueAndPullRequest, isPersonComment, isStopComment, roundsByStage,
} from "@/features/dashboard/utils/work-rounds";
import type { IssueDetail } from "@/types/dashboard";
import type { Comment, WorkflowRun } from "@/types/github";
import styles from "@styles/app/routes/issues/issue/overview.module.css";

const RESULT_START: string = "🤖 Claude 실행 결과";

/** 완료 기준을 어디서 읽었는지입니다. 본문에 있으면 본문이 이미 보여 주므로 따로 그리지 않아요. */
enum ChecklistSource {
  BODY = "body",
  COMMENT = "comment",
  NONE = "none",
}

interface Checklist {
  readonly source: ChecklistSource;
  readonly items: readonly string[];
}

/** 엔진처럼 본문을 먼저 보고, 없으면 사람이 코멘트로 단 완료 기준을 최신 것부터 봅니다. */
function checklistOfIssue(detail: IssueDetail): Checklist {
  const fromBody: string[] = doneChecklist(detail.issue.body ?? "");
  if (fromBody.length > 0) {
    return { source: ChecklistSource.BODY, items: fromBody };
  }
  for (const comment of detail.comments.toReversed()) {
    const fromComment: string[] = isPersonComment(comment) ? doneChecklist(comment.body) : [];
    if (fromComment.length > 0) {
      return { source: ChecklistSource.COMMENT, items: fromComment };
    }
  }
  return { source: ChecklistSource.NONE, items: [] };
}

/** 멈춤 알림의 첫 줄에서 머리 표시(⚠️, #)를 떼어 한 줄로 돌려줍니다. */
function firstLineOfStop(comment: Comment): string {
  return (comment.body.split("\n")[0] ?? "").replace(/^(?:⚠️|#|\s)+/u, "");
}

export function IssueOverviewRoute(): JSX.Element {
  const detail: IssueDetail = useOutletContext<IssueDetail>();
  const state: StageState = stageOfDetail(detail);
  const run: WorkflowRun | null = unfinishedRunOfDetail(detail);
  const checklist: Checklist = checklistOfIssue(detail);
  const comments: Comment[] = commentsOfIssueAndPullRequest(detail);
  const result: Comment | undefined = comments.findLast((comment: Comment) => comment.body.startsWith(RESULT_START));
  const isClosed: boolean = detail.issue.state === "closed";
  const body: string = (detail.issue.body ?? "").trim();
  const activity: Comment | undefined = activityOfRun(comments, run);
  // 마지막 실행 결과보다 나중에 남은 멈춤 알림만 아직 사람이 볼 일로 친다
  const stop: Comment | undefined = comments.findLast(isStopComment);
  const openStop: Comment | undefined = stop !== undefined && (result === undefined || stop.created_at > result.created_at)
    ? stop
    : undefined;
  const activityPath: string = issuePath(detail.issue.number, "activity");
  return (
    <>
      <Section card={false} divided title="진행 상황" description="이슈가 지나는 단계 중 지금 어디에 있는지 보여 줘요.">
        <StageFlow state={state} rounds={roundsByStage(comments)} />
        {openStop === undefined
          ? null
          : (
            <p className={styles.stop} role="note">
              <strong>{isClosed ? "닫히기 전 남은 확인 요청이 있어요." : "사람이 확인해야 할 일이 있어요."}</strong>{" "}
              <span className="data">{firstLineOfStop(openStop)}</span>{" "}
              <Link to={activityPath}>활동 탭에서 보기</Link>
            </p>
          )}
        {/* 도는 동안만 실시간 로그를 둔다. 끝난 로그는 활동 탭에 그대로 남아 있다 */}
        {run !== null
          ? <LiveActivity comment={activity} run={run} />
          : activity === undefined
            ? null
            : <p className={styles.more}>마지막 활동은 <Link to={activityPath}>활동 탭</Link>에서 볼 수 있어요.</p>}
      </Section>
      <Section
        card={false}
        divided
        title="이슈 본문"
        description={checklist.source === ChecklistSource.BODY
          ? "사람이 Claude 에게 맡긴 일이에요. 완료 기준도 본문 안에 있어요. 고치려면 고치기 탭을 쓰세요."
          : "사람이 Claude 에게 맡긴 일이에요. 고치려면 고치기 탭을 쓰세요."}
      >
        {body === ""
          ? (
            <EmptyState
              compact
              title="본문이 없어요."
              description={isClosed ? undefined : "고치기 탭에서 목표와 완료 기준을 적어 주면 Claude 가 더 정확히 일해요."}
            />
          )
          : <div className={styles.body}><MarkdownView text={body} /></div>}
      </Section>
      {checklist.source === ChecklistSource.BODY
        ? null
        : (
          <Section
            card={false}
            divided
            title="완료 기준"
            description={checklist.source === ChecklistSource.COMMENT
              ? "본문에 없어 사람이 코멘트로 단 기준을 써요. 이 조건을 모두 채우면 일이 끝나요."
              : "이 조건을 모두 채우면 일이 끝난 거예요. 테스터가 하나씩 확인해요."}
          >
            {checklist.items.length === 0
              ? (
                <EmptyState
                  compact
                  title={isClosed ? "완료 기준 없이 닫힌 이슈예요." : "완료 기준이 없어요."}
                  description={isClosed ? undefined : "본문에 '## 완료 기준' 절을 두고 '- ' 목록으로 적어 주세요."}
                />
              )
              : (
                <ul className={styles.checklist}>
                  {checklist.items.map((item: string) => <li key={item}><MarkdownView text={item} inline /></li>)}
                </ul>
              )}
          </Section>
        )}
      <Section card={false} divided title="마지막 실행 결과" description="Claude 가 마지막으로 일을 마치고 남긴 보고예요.">
        <CommentList
          comments={result === undefined ? [] : [result]}
          compactEmpty
          emptyTitle={isClosed ? "실행 결과 보고 없이 닫힌 이슈예요." : "아직 실행 결과 보고가 없어요."}
          emptyDescription={isClosed ? undefined : "일꾼이 한 차례 일을 마치면 한 일, 바뀐 파일, 못 한 것을 정리해 남겨요."}
        />
      </Section>
      <CommentForm issue={detail.issue} />
    </>
  );
}
