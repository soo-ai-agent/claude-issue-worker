import type { JSX, RefObject } from "react";
import { Button } from "@/components/ui/button";
import { REPOSITORY } from "@/config/dashboard";
import { findReviewedSha, findUnreviewedSha } from "@/features/dashboard/utils/merge-block";
import { UncheckedNotice } from "@/features/editor/components/unchecked-notice";
import { useFocusOnShow } from "@/features/editor/hooks/use-focus-on-show";
import { isUnchecked } from "@/features/editor/utils/commit-block";
import type { IssueDetail } from "@/types/issue-detail";
import styles from "./files.module.css";
import baseStyles from "@/components/ui/base.module.css";

interface CommitNoticeProps {
  branch: string;
  detail: IssueDetail | null;
  committed: string | null;
  codeRef: string;
  isFocusedOnShow: boolean;
  onDismiss: () => void;
}

export function CommitNotice({ branch, detail, committed, codeRef, isFocusedOnShow, onDismiss }: CommitNoticeProps): JSX.Element | null {
  if (detail === null) {
    return committed === codeRef ? <DirectNotice branch={branch} sha={committed} isFocusedOnShow={isFocusedOnShow} onDismiss={onDismiss} /> : null;
  }

  const reviewedSha: string | null = findReviewedSha(detail.pullRequestComments);
  if (isUnchecked(committed, codeRef, reviewedSha)) {
    return <UncheckedNotice detail={detail} sha={committed} isMine isFocusedOnShow={isFocusedOnShow} onDismiss={onDismiss} />;
  }

  const unreviewedSha: string | null = findUnreviewedSha(detail.pullRequest, detail.pullRequestComments);
  if (unreviewedSha === codeRef) {
    return <UncheckedNotice detail={detail} sha={unreviewedSha} isMine={false} />;
  }
  return <></>;
}

interface DirectNoticeProps {
  branch: string;
  sha: string;
  isFocusedOnShow: boolean;
  onDismiss: () => void;
}

function DirectNotice({ branch, sha, isFocusedOnShow, onDismiss }: DirectNoticeProps): JSX.Element {
  const sectionRef: RefObject<HTMLElement | null> = useFocusOnShow(isFocusedOnShow);
  return (
    <section ref={sectionRef} className={styles.direct} tabIndex={-1} aria-label="기본 코드에 올린 커밋 안내">
      <p role="status">
        <strong>
          커밋 <code className={baseStyles.data}>{sha.slice(0, 7)}</code> 를 기본 코드(
          <code className={baseStyles.data}>{branch}</code>)에 올렸어요.
        </strong>{" "}
        테스트와 리뷰 없이 바로 반영됐어요. Eval 이나 이 저장소에 따로 둔 자동 검사, 배포는 돌 수 있어요.
      </p>
      <a href={`https://github.com/${REPOSITORY}/commit/${sha}`} target="_blank" rel="noopener noreferrer">
        GitHub 에서 이 커밋 보기(새 탭)
      </a>
      <Button onClick={onDismiss}>닫기</Button>
    </section>
  );
}
