import type { JSX } from "react";
import { Link } from "react-router-dom";

import { Section } from "@/components/ui/section";
import { issuePath } from "@/config/paths";
import { CommentList } from "@/features/dashboard/components/comment-list";
import { type IssueTestView, useIssueTest } from "@/features/dashboard/hooks/use-issue-test";
import styles from "./issue-test.module.css";

/** 이슈의 테스트 탭입니다. 테스터가 남긴 결과와 테스터가 올린 커밋으로 가는 길을 보여 줍니다. */
export function IssueTest({ issueNumber }: { readonly issueNumber: number }): JSX.Element {
  const view: IssueTestView = useIssueTest(issueNumber);
  if (view.status === "pending") {
    return <></>;
  }
  return (
    <>
      <Section card={false} divided title="테스트 결과" hideTitle description="테스터가 완료 기준마다 확인한 결과예요.">
        <CommentList
          comments={view.comments}
          emptyTitle={view.isClosed ? "테스트 기록 없이 닫힌 이슈예요." : "아직 테스트 결과가 없어요."}
          emptyDescription={view.isClosed
            ? "테스트 단계에 오기 전에 닫히거나 병합됐어요."
            : "일꾼이 PR 을 올리면 테스터가 결과를 남겨요."}
        />
      </Section>
      {/* 테스터가 올린 커밋의 내용은 커밋 탭이 보여 준다. 여기서는 몇 개인지와 가는 길만 둔다 */}
      {view.firstTesterSha === null
        ? null
        : (
          <p className={styles.more}>
            테스터가 올린 커밋 <span className="data">{view.testerCommitCount}</span>개는{" "}
            <Link to={issuePath(issueNumber, `commits/${view.firstTesterSha}`)}>커밋 탭에서 보기</Link>
          </p>
        )}
    </>
  );
}
