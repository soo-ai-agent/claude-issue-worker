import type { UseQueryResult } from "@tanstack/react-query";
import { type JSX, type SyntheticEvent, useState } from "react";

import { useGetFullLog } from "@/features/workspace/hooks/use-get-full-log";
import { type LogEntry, LogKind, logEntries } from "@/features/workspace/utils/full-log";
import styles from "@styles/features/workspace/components/full-log-view.module.css";

interface FullLogViewProps {
  readonly workspaceName: string;
  readonly threadId: string;
  readonly run: number;
}

function LogBody({ text }: { text: string | null }): JSX.Element {
  if (text === null) {
    return <p className={styles.note}>이 차례는 전체 기록이 없어요. 기록을 남기기 전에 돈 실행이에요.</p>;
  }
  return (
    <ol className={styles.entries}>
      {logEntries(text).map((entry: LogEntry, index: number) => (
        <li key={index} className={styles.entry} data-kind={entry.kind} data-error={entry.isError ? "true" : undefined}>
          <span className={styles.title}>{entry.kind === LogKind.TOOL ? `● ${entry.title}` : entry.title}</span>
          {entry.body === "" ? null : <pre className={styles.body}>{entry.body}</pre>}
        </li>
      ))}
    </ol>
  );
}

/** CLI 화면과 같은 내용(Claude 의 말, 도구 입력과 결과)을 펼쳤을 때 읽어 보여 줍니다. */
export function FullLogView({ workspaceName, threadId, run }: FullLogViewProps): JSX.Element {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const logQuery: UseQueryResult<string | null, Error> = useGetFullLog(workspaceName, threadId, run, isOpen);
  return (
    <details
      className={styles.log}
      onToggle={(event: SyntheticEvent<HTMLDetailsElement>): void => setIsOpen(event.currentTarget.open)}
    >
      <summary>전체 기록 — CLI 화면과 같은 내용</summary>
      {logQuery.isPending && isOpen ? <p className={styles.note}>불러오는 중…</p> : null}
      {logQuery.isError ? <p className={styles.note}>기록을 불러오지 못했어요.</p> : null}
      {logQuery.data === undefined ? null : <LogBody text={logQuery.data} />}
    </details>
  );
}
