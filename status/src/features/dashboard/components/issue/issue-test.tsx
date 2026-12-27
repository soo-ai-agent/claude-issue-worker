import { Link } from "react-router-dom";

import { Section } from "@/components/ui/section";
import { getIssuePath } from "@/config/paths";
import { CommentList } from "@/features/dashboard/components/comment-list";
import { useIssueTest } from "@/features/dashboard/hooks/use-issue-test";
import styles from "./issue-test.module.css";

export function IssueTest({ issueNumber }: { issueNumber: number }) {
  const view = useIssueTest(issueNumber);
  if (view.status === "pending") {
    return null;
  }
  return (
    <>
      <Section
        card={false}
        divided
        title="테스트 결과"
        hideTitle
        description="테스터가 완료 기준마다 확인한 결과예요."
      >
        <CommentList
          comments={view.comments}
          emptyTitle={
            view.isClosed ? "테스트 기록 없이 닫힌 이슈예요." : "아직 테스트 결과가 없어요."
          }
          emptyDescription={
            view.isClosed
              ? "테스트 단계에 오기 전에 닫히거나 병합됐어요."
              : "일꾼이 PR 을 올리면 테스터가 결과를 남겨요."
          }
        />
      </Section>
      {view.firstTesterSha === null ? null : (
        <p className={styles.more}>
          테스터가 올린 커밋 <span className="data">{view.testerCommitCount}</span>개는{" "}
          <Link to={getIssuePath(issueNumber, `commits/${view.firstTesterSha}`)}>
            커밋 탭에서 보기
          </Link>
        </p>
      )}
    </>
  );
}
