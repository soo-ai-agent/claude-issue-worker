import type { JSX, RefObject } from "react";
import type { Label } from "@/types/github/label";
import { Button } from "@/components/ui/button";
import { EngineLabel } from "@/config/engine";
import { RunChecks } from "@/features/editor/components/run-checks";
import { useFocusOnShow } from "@/features/editor/hooks/use-focus-on-show";
import type { IssueDetail } from "@/types/issue-detail";
import styles from "./commit-panel.module.css";
import baseStyles from "@/components/ui/base.module.css";

interface UncheckedNoticeProps {
  detail: IssueDetail;
  sha: string;
  isMine: boolean;
  isFocusedOnShow?: boolean;
  onDismiss?: () => void;
}

export function UncheckedNotice({ detail, sha, isMine, isFocusedOnShow = false, onDismiss }: UncheckedNoticeProps): JSX.Element {
  const sectionRef: RefObject<HTMLElement | null> = useFocusOnShow(isFocusedOnShow);

  const hasPassedLabel: boolean | undefined = detail.pullRequest?.labels.some((label: Label): boolean => label.name === EngineLabel.PASSED || label.name === EngineLabel.CI);
  return (
    <section ref={sectionRef} className={styles.unchecked} tabIndex={-1} aria-label="검사를 거치지 않은 커밋 안내">
      <p role="status">
        {isMine ? (
          <>
            <strong>
              커밋 <code className={baseStyles.data}>{sha.slice(0, 7)}</code> 를 작업 브랜치에 올렸어요.
            </strong>{" "}
            아직 테스트와 리뷰를 거치지 않았어요.
            {hasPassedLabel && " PR 에 남아 있는 「통과」 표시는 이 커밋을 올리기 전의 결과예요."}
          </>
        ) : (
          <>
            <strong>리뷰 뒤에 올라온 커밋이 있어요.</strong> 마지막 커밋 <code className={baseStyles.data}>{sha.slice(0, 7)}</code> 는 테스트와 리뷰를 거치지 않았어요. 「통과」 표시는 그 커밋이
            올라오기 전의 결과예요. 병합하기 전에 테스트와 리뷰를 다시 돌려 주세요.
          </>
        )}
      </p>
      {detail.pullRequest === null ? (
        <p>아직 PR 이 없어요. Claude 가 이 이슈를 다시 시작해 PR 을 열면, 그때 테스트와 리뷰가 내 커밋까지 함께 봐요.</p>
      ) : (
        <RunChecks pr={detail.pullRequest.number} label="테스트와 리뷰 다시 돌리기" />
      )}
      {onDismiss !== undefined ? (
        <Button className={styles.dismiss} onClick={onDismiss}>
          닫기
        </Button>
      ) : (
        <></>
      )}
    </section>
  );
}
