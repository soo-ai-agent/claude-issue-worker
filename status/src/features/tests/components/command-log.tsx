import type { JSX } from "react";

import { type CommandLogView, useCommandLog } from "@/features/tests/hooks/use-command-log";
import styles from "./tests.module.css";

/** PR 의 마지막 테스트에서 검사 명령이 남긴 출력을 접어 보입니다. 출력이 없으면 그리지 않아요. */
export function CommandLog({ pr }: { readonly pr: number }): JSX.Element {
  const log: CommandLogView = useCommandLog(pr);
  if (log.status === "hidden") {
    return <></>;
  }
  return (
    <details className={styles.log}>
      <summary>검사 명령 출력 보기</summary>
      <pre>{log.text}</pre>
    </details>
  );
}
