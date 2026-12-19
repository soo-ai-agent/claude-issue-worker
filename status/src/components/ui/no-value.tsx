import type { JSX } from "react";

import styles from "@styles/components/ui/no-value.module.css";

/** 값이 없을 때 글자로 쓰는 표시. 문자열이 필요한 곳(title, 합친 글)에서 씁니다. */
export const EMPTY_VALUE: string = "—";

/**
 * 표 칸이나 정보 줄에서 값이 없을 때 쓰는 흐린 줄표입니다. 화면 낭독기는 "없음"으로 읽어요.
 *
 * 예: `<td>{run.branch ?? <NoValue />}</td>`
 */
export function NoValue(): JSX.Element {
  return <span className={styles.noValue} role="img" aria-label="없음">{EMPTY_VALUE}</span>;
}
