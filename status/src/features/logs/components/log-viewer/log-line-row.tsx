import { type JSX, memo, type NamedExoticComponent } from "react";

import type { LogLine } from "@/features/logs/types/log-line";
import { lineKind } from "@/features/logs/utils/sections";
import styles from "@/features/logs/components/logs.module.css";

// git push 가 남긴 PR 주소 같은 맨 주소 줄
const URL_LINE_PATTERN: RegExp = /^https?:\/\/\S+$/;

interface LogLineRowProps {
  readonly line: LogLine;
}

/**
 * 로그 한 줄입니다.
 * memo: 찾기를 칠 때마다 실행 로그가 다시 그려져도 줄 수천 개는 그대로 둬요. 받는 props 는 바뀌지 않는 줄 객체 하나뿐이에요.
 */
export const LogLineRow: NamedExoticComponent<LogLineRowProps> = memo(function LogLineRow({ line }: LogLineRowProps): JSX.Element {
  return (
    <div className={styles.line} data-kind={lineKind(line)}>
      <span className={styles.number} aria-hidden="true">{line.number}</span>
      {/* 색만으로 알리지 않는다. 오류 줄은 ! 표시와 낭독용 글자를 함께 둔다 */}
      <span className={styles.mark} aria-hidden="true">{line.isError ? "!" : ""}</span>
      <span className={styles.text} title={line.text}>
        {line.isError ? <span className="sr-only">오류: </span> : null}
        {/* 맨 주소 줄은 링크로 */}
        {URL_LINE_PATTERN.test(line.text) ? <a href={line.text} target="_blank" rel="noopener noreferrer">{line.text}</a> : line.text}
      </span>
    </div>
  );
});
