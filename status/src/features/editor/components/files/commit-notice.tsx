// 마지막 커밋이 테스트와 리뷰를 거치지 않았으면 알린다
import { useEffect, useRef } from "react";

import { Button } from "@/components/ui/button";
import { REPOSITORY } from "@/config/dashboard";
import { findReviewedSha, findUnreviewedSha } from "@/features/dashboard/utils/merge-block";
import { UncheckedNotice } from "@/features/editor/components/unchecked-notice";
import { isUnchecked } from "@/features/editor/utils/commit-block";
import type { IssueDetail } from "@/types/shared";
import styles from "./files.module.css";

interface CommitNoticeProps {
  branch: string;
  detail: IssueDetail | null;
  // 이 화면에서 마지막으로 올린 커밋
  committed: string | null;
  codeRef: string;
  focusOnShow: boolean;
  onDismiss: () => void;
}

export function CommitNotice({
  branch,
  detail,
  committed,
  codeRef,
  focusOnShow,
  onDismiss,
}: CommitNoticeProps) {
  if (detail === null) {
    return committed === codeRef ? (
      <DirectNotice
        branch={branch}
        sha={committed}
        focusOnShow={focusOnShow}
        onDismiss={onDismiss}
      />
    ) : null;
  }

  const reviewedSha = findReviewedSha(detail.pullRequestComments);
  if (committed !== null && isUnchecked(committed, codeRef, reviewedSha)) {
    return (
      <UncheckedNotice
        detail={detail}
        sha={committed}
        isMine
        focusOnShow={focusOnShow}
        onDismiss={onDismiss}
      />
    );
  }

  const unreviewedSha = findUnreviewedSha(detail.pullRequest, detail.pullRequestComments);
  if (unreviewedSha === codeRef) {
    return <UncheckedNotice detail={detail} sha={unreviewedSha} isMine={false} />;
  }
  return null;
}

interface DirectNoticeProps {
  branch: string;
  sha: string;
  focusOnShow: boolean;
  onDismiss: () => void;
}

// 기본 코드에 바로 올린 커밋을 알린다
function DirectNotice({ branch, sha, focusOnShow, onDismiss }: DirectNoticeProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const focusOnShowRef = useRef(focusOnShow);
  useEffect(() => {
    if (focusOnShowRef.current) {
      sectionRef.current?.focus();
    }
  }, []);
  return (
    <section
      ref={sectionRef}
      className={styles.direct}
      tabIndex={-1}
      aria-label="기본 코드에 올린 커밋 안내"
    >
      <p role="status">
        <strong>
          커밋 <code className="data">{sha.slice(0, 7)}</code> 를 기본 코드(
          <code className="data">{branch}</code>)에 올렸어요.
        </strong>{" "}
        테스트와 리뷰 없이 바로 반영됐어요. Eval 이나 이 저장소에 따로 둔 자동 검사, 배포는 돌 수
        있어요.
      </p>
      <a
        href={`https://github.com/${REPOSITORY}/commit/${sha}`}
        target="_blank"
        rel="noopener noreferrer"
      >
        GitHub 에서 이 커밋 보기(새 탭)
      </a>
      <Button onClick={onDismiss}>닫기</Button>
    </section>
  );
}
