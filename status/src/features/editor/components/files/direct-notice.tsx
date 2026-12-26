import { type JSX, type RefObject, useEffect, useRef } from "react";

import { Button } from "@/components/ui/button";
import { REPOSITORY } from "@/config/dashboard";
import styles from "./files.module.css";

interface DirectNoticeProps {
  readonly branch: string;
  readonly sha: string;
  // 뜰 때 키보드 포커스를 데려올지. 커밋을 올린 바로 뒤에만 켠다(커밋 칸이 사라져 포커스가 갈 곳을 잃는다)
  readonly focusOnShow: boolean;
  readonly onDismiss: () => void;
}

/**
 * 기본 브랜치에 바로 올린 커밋을 알립니다. 검사를 거치지 않고 이미 반영됐다는 사실만 말해요.
 * 엔진은 기본 브랜치의 push 에 테스터와 리뷰어를 돌리지 않아요(템플릿 워크플로 가운데 push 에 반응하는 것은 claude-eval 뿐이에요).
 */
export function DirectNotice({branch, sha, focusOnShow, onDismiss}: DirectNoticeProps): JSX.Element {
  const sectionRef: RefObject<HTMLElement | null> = useRef<HTMLElement>(null);
  // 뜰 때의 값만 본다. 뜬 뒤에 바뀌어도 포커스를 다시 옮기지 않는다
  const focusOnShowRef: RefObject<boolean> = useRef<boolean>(focusOnShow);
  useEffect((): void => {
    if (focusOnShowRef.current) {
      sectionRef.current?.focus();
    }
  }, []);
  return (
    <section ref={sectionRef} className={styles.direct} tabIndex={-1} aria-label="기본 코드에 올린 커밋 안내">
      <p role="status">
        <strong>커밋 <code className="data">{sha.slice(0, 7)}</code> 를 기본 코드(<code className="data">{branch}</code>)에 올렸어요.</strong>{" "}
        테스트와 리뷰 없이 바로 반영됐어요. Eval 이나 이 저장소에 따로 둔 자동 검사, 배포는 돌 수 있어요.
      </p>
      <a href={`https://github.com/${REPOSITORY}/commit/${sha}`} target="_blank" rel="noopener noreferrer">GitHub 에서 이 커밋 보기(새 탭)</a>
      <Button onClick={onDismiss}>닫기</Button>
    </section>
  );
}
