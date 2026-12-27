// 테스트와 리뷰를 거치지 않은 커밋이 작업 브랜치에 있다고 알린다
import { useEffect, useRef } from "react";

import { Button } from "@/components/ui/button";
import { EngineLabel } from "@/config/engine";
import { RunChecks } from "@/features/editor/components/run-checks";
import type { IssueDetail } from "@/types/shared";
import styles from "./commit-panel.module.css";

interface UncheckedNoticeProps {
  detail: IssueDetail;
  sha: string;
  // 이 화면에서 내가 올린 커밋인지
  isMine: boolean;
  focusOnShow?: boolean;
  onDismiss?: () => void;
}

export function UncheckedNotice({
  detail,
  sha,
  isMine,
  focusOnShow = false,
  onDismiss,
}: UncheckedNoticeProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const focusOnShowRef = useRef(focusOnShow);
  useEffect(() => {
    if (focusOnShowRef.current) {
      sectionRef.current?.focus();
    }
  }, []);

  const hasPassedLabel = detail.pullRequest?.labels.some(
    (label) => label.name === EngineLabel.PASSED || label.name === EngineLabel.CI,
  );
  return (
    <section
      ref={sectionRef}
      className={styles.unchecked}
      tabIndex={-1}
      aria-label="검사를 거치지 않은 커밋 안내"
    >
      <p role="status">
        {isMine ? (
          <>
            <strong>
              커밋 <code className="data">{sha.slice(0, 7)}</code> 를 작업 브랜치에 올렸어요.
            </strong>{" "}
            아직 테스트와 리뷰를 거치지 않았어요.
            {hasPassedLabel && " PR 에 남아 있는 「통과」 표시는 이 커밋을 올리기 전의 결과예요."}
          </>
        ) : (
          <>
            <strong>리뷰 뒤에 올라온 커밋이 있어요.</strong> 마지막 커밋{" "}
            <code className="data">{sha.slice(0, 7)}</code> 는 테스트와 리뷰를 거치지 않았어요.
            「통과」 표시는 그 커밋이 올라오기 전의 결과예요. 병합하기 전에 테스트와 리뷰를 다시
            돌려 주세요.
          </>
        )}
      </p>
      {detail.pullRequest === null ? (
        <p>
          아직 PR 이 없어요. Claude 가 이 이슈를 다시 시작해 PR 을 열면, 그때 테스트와 리뷰가 내
          커밋까지 함께 봐요.
        </p>
      ) : (
        <RunChecks pr={detail.pullRequest.number} label="테스트와 리뷰 다시 돌리기" />
      )}
      {onDismiss !== undefined && (
        <Button className={styles.dismiss} onClick={onDismiss}>
          닫기
        </Button>
      )}
    </section>
  );
}
