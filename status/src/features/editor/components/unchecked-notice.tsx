import { type JSX, type RefObject, useEffect, useRef } from "react";

import { Button } from "@/components/ui/button";
import { RunChecks } from "@/features/editor/components/run-checks";
import { looksPassed } from "@/features/editor/utils/commit-block";
import type { IssueDetail } from "@/types/issue-detail";
import styles from "./commit-panel.module.css";

interface UncheckedNoticeProps {
  readonly detail: IssueDetail;
  // 테스트와 리뷰를 거치지 않은 맨 앞 커밋
  readonly sha: string;
  // 이 브라우저에서 방금 올린 커밋이면 true. 아니면 리뷰 표식으로 알아낸 것이다(누가 올렸는지 모른다)
  readonly isMine: boolean;
  // 뜰 때 키보드 포커스를 데려올지. 커밋을 올린 바로 뒤에만 켠다(커밋 칸이 사라져 포커스가 갈 곳을 잃는다)
  readonly focusOnShow?: boolean;
  // 안내를 닫는 길. 내가 올린 커밋의 안내에만 있다
  readonly onDismiss?: () => void;
}

/**
 * 맨 앞 커밋이 아직 테스트와 리뷰를 거치지 않았다고 알립니다. 「파일」 화면(이슈의 작업 브랜치를 볼 때)과 이슈의 「PR」 탭이 함께 써요.
 *
 * 엔진은 사람이 작업 브랜치에 직접 올린 커밋에 테스터와 리뷰어를 다시 돌리지 않아요(템플릿 워크플로에 pull_request 트리거가 없어요).
 * PR 의 통과 라벨도 그대로 남으므로, 여기서 그 사실과 다시 돌리는 길을 알려요.
 */
export function UncheckedNotice({detail, sha, isMine, focusOnShow = false, onDismiss}: UncheckedNoticeProps): JSX.Element {
  const sectionRef: RefObject<HTMLElement | null> = useRef<HTMLElement>(null);
  // 뜰 때의 값만 본다. 뜬 뒤에 바뀌어도 포커스를 다시 옮기지 않는다
  const focusOnShowRef: RefObject<boolean> = useRef<boolean>(focusOnShow);
  useEffect((): void => {
    if (focusOnShowRef.current) {
      sectionRef.current?.focus();
    }
  }, []);
  return (
    <section ref={sectionRef} className={styles.unchecked} tabIndex={-1} aria-label="검사를 거치지 않은 커밋 안내">
      <p role="status">
        {isMine
          ? (
            <>
              <strong>커밋 <code className="data">{sha.slice(0, 7)}</code> 를 작업 브랜치에 올렸어요.</strong>{" "}
              아직 테스트와 리뷰를 거치지 않았어요.
              {detail.pullRequest !== null && looksPassed(detail.pullRequest.labels)
                ? " PR 에 남아 있는 「통과」 표시는 이 커밋을 올리기 전의 결과예요."
                : <></>}
            </>
          )
          : (
            <>
              <strong>리뷰 뒤에 올라온 커밋이 있어요.</strong>{" "}
              마지막 커밋 <code className="data">{sha.slice(0, 7)}</code> 는 테스트와 리뷰를 거치지 않았어요.
              「통과」 표시는 그 커밋이 올라오기 전의 결과예요. 병합하기 전에 테스트와 리뷰를 다시 돌려 주세요.
            </>
          )}
      </p>
      {detail.pullRequest === null
        ? <p>아직 PR 이 없어요. Claude 가 이 이슈를 다시 시작해 PR 을 열면, 그때 테스트와 리뷰가 내 커밋까지 함께 봐요.</p>
        : <RunChecks pr={detail.pullRequest.number} label="테스트와 리뷰 다시 돌리기" />}
      {onDismiss === undefined ? <></> : <Button className={styles.dismiss} onClick={onDismiss}>닫기</Button>}
    </section>
  );
}
