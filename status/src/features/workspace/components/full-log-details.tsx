import type { JSX, SyntheticEvent } from "react";

import { LogBody } from "@/features/workspace/components/full-log-view";
import { type FullLogDetailsView, useFullLogDetails } from "@/features/workspace/hooks/use-full-log-details";
import styles from "./full-log-view.module.css";

/** Claude Code 터미널과 같은 모양으로 Claude 의 말, 도구 호출과 결과를 펼쳤을 때 읽어 보여 줍니다. */
export function FullLogDetails({workspaceName, threadId, run}: { workspaceName: string; threadId: string; run: number }): JSX.Element {
  const log: FullLogDetailsView = useFullLogDetails(workspaceName, threadId, run);
  return (
    <details className={styles.log} onToggle={(event: SyntheticEvent<HTMLDetailsElement>): void => log.changeOpen(event.currentTarget.open)}>
      <summary>전체 기록</summary>
      {log.isLoading ? <p className={styles.note}>불러오는 중…</p> : <></>}
      {log.isFailed ? <p className={styles.note} data-error="true">기록을 불러오지 못했어요.</p> : <></>}
      {log.loaded === null ? <></> : <LogBody text={log.loaded.text} />}
    </details>
  );
}
