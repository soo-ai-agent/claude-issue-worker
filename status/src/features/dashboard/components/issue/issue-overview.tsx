import type { JSX } from "react";
import { Link } from "react-router-dom";

import { Section } from "@/components/ui/section";
import { issuePath } from "@/config/paths";
import { CommentForm } from "@/features/dashboard/components/comment-form";
import { CommentList } from "@/features/dashboard/components/comment-list";
import { LiveActivity } from "@/features/dashboard/components/live-activity";
import { StageFlow } from "@/features/dashboard/components/stage-flow";
import { type IssueOverviewView, useIssueOverview } from "@/features/dashboard/hooks/use-issue-overview";
import styles from "./issue-overview.module.css";

/** 이슈의 개요 탭입니다. 진행 상황, 마지막 실행 결과, 코멘트 칸을 보여 줍니다. */
export function IssueOverview({ issueNumber }: { readonly issueNumber: number }): JSX.Element {
  const view: IssueOverviewView = useIssueOverview(issueNumber);
  if (view.status === "pending") {
    return <></>;
  }
  const isClosed: boolean = view.issue.state === "closed";
  const activityPath: string = issuePath(issueNumber, "activity");
  return (
    <>
      <Section card={false} divided title="진행 상황">
        <StageFlow state={view.state} rounds={view.rounds} />
        {view.openStopLine === null
          ? null
          : (
            <p className={styles.stop} role="note">
              <strong>{isClosed ? "닫히기 전 남은 확인 요청이 있어요." : "사람이 확인해야 할 일이 있어요."}</strong>{" "}
              <span className="data">{view.openStopLine}</span>{" "}
              <Link to={activityPath}>자세히 보기</Link>
            </p>
          )}
        {/* 도는 동안만 실시간 로그를 둔다. 끝난 로그는 활동 탭에 그대로 남아 있다 */}
        {view.run !== null
          ? <LiveActivity comment={view.activity} run={view.run} />
          : view.activity === null || view.openStopLine !== null
            ? null
            : <p className={styles.more}><Link to={activityPath}>마지막 활동 보기</Link></p>}
      </Section>
      <Section card={false} divided title="마지막 실행 결과">
        <CommentList
          comments={view.results}
          compactEmpty
          emptyTitle={isClosed ? "실행 결과 보고 없이 닫힌 이슈예요." : "아직 실행 결과 보고가 없어요."}
          emptyDescription={isClosed ? undefined : "일꾼이 일을 마치면 보고를 남겨요."}
        />
        {view.hasCodeSection
          ? <p className={styles.more}><Link to={issuePath(issueNumber, "commits")}>바뀐 코드 보기</Link></p>
          : null}
      </Section>
      <CommentForm issue={view.issue} />
    </>
  );
}
