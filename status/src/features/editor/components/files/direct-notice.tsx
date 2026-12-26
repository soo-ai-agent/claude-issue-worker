import { type JSX, type RefObject, useEffect, useRef } from "react";

import { Button } from "@/components/ui/button";
import { REPOSITORY } from "@/config/dashboard";
import styles from "./files.module.css";

interface DirectNoticeProps {
  readonly branch: string;
  readonly sha: string;
  readonly focusOnShow: boolean;
  readonly onDismiss: () => void;
}

export function DirectNotice({branch, sha, focusOnShow, onDismiss}: DirectNoticeProps): JSX.Element {
  const sectionRef: RefObject<HTMLElement | null> = useRef<HTMLElement>(null);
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
