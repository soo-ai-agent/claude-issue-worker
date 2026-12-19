import type { UseQueryResult } from "@tanstack/react-query";
import { type JSX, type SyntheticEvent, useState } from "react";

import { useGetFullLog } from "@/features/workspace/hooks/use-get-full-log";
import { type LogEntry, LogKind, logEntries } from "@/features/workspace/utils/full-log";
import styles from "@styles/features/workspace/components/full-log-view.module.css";

// 터미널처럼 긴 결과는 앞 몇 줄만 보이고 나머지는 펼쳐 본다
const VISIBLE_LINES: number = 5;

interface FullLogViewProps {
  readonly workspaceName: string;
  readonly threadId: string;
  readonly run: number;
}

function diffKind(line: string): string | undefined {
  if (line.startsWith("+ ")) {
    return "added";
  }
  if (line.startsWith("- ")) {
    return "removed";
  }
  return undefined;
}

/** ⎿ 아래 줄들입니다. diff 가 아니면 VISIBLE_LINES 줄 넘는 부분을 접어 둡니다. */
function Output({ entry }: { entry: LogEntry }): JSX.Element {
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const lines: string[] = entry.body.split("\n");
  const hidden: number = entry.isDiff || isExpanded ? 0 : Math.max(0, lines.length - VISIBLE_LINES);
  const shown: string[] = hidden === 0 ? lines : lines.slice(0, VISIBLE_LINES);
  return (
    <div className={styles.output} data-error={entry.isError ? "true" : undefined}>
      <span className={styles.elbow} aria-hidden="true">⎿</span>
      <div className={styles.lines}>
        {shown.map((line: string, index: number) => (
          <div key={index} className={styles.line} data-diff={entry.isDiff ? diffKind(line) : undefined}>{line}</div>
        ))}
        {hidden === 0
          ? null
          : (
            <button type="button" className={styles.more} onClick={(): void => setIsExpanded(true)}>
              … +{hidden} lines (펼치기)
            </button>
          )}
      </div>
    </div>
  );
}

function Entry({ entry }: { entry: LogEntry }): JSX.Element {
  if (entry.kind === LogKind.RESULT) {
    return <Output entry={entry} />;
  }
  return (
    <div className={styles.entry} data-kind={entry.kind} data-error={entry.isError ? "true" : undefined}>
      <div className={styles.head}>
        <span className={styles.dot} aria-hidden="true">⏺</span>
        <span className={styles.title}>{entry.title}</span>
      </div>
      {entry.body === "" ? null : <Output entry={entry} />}
    </div>
  );
}

function LogBody({ text }: { text: string | null }): JSX.Element {
  if (text === null) {
    return <p className={styles.note}>이 차례는 전체 기록이 없어요. 중간에 멈췄거나 기록 기능이 생기기 전에 돈 실행이에요.</p>;
  }
  return (
    <div className={styles.terminal}>
      {logEntries(text).map((entry: LogEntry, index: number) => <Entry key={index} entry={entry} />)}
    </div>
  );
}

/** Claude Code 터미널과 같은 모양으로 Claude 의 말, 도구 호출과 결과를 펼쳤을 때 읽어 보여 줍니다. */
export function FullLogView({ workspaceName, threadId, run }: FullLogViewProps): JSX.Element {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const logQuery: UseQueryResult<string | null, Error> = useGetFullLog(workspaceName, threadId, run, isOpen);
  return (
    <details
      className={styles.log}
      onToggle={(event: SyntheticEvent<HTMLDetailsElement>): void => setIsOpen(event.currentTarget.open)}
    >
      <summary>전체 기록 보기(도구 호출과 결과까지)</summary>
      {logQuery.isPending && isOpen ? <p className={styles.note}>불러오는 중…</p> : null}
      {logQuery.isError ? <p className={styles.note} data-error="true">기록을 불러오지 못했어요.</p> : null}
      {logQuery.data === undefined ? null : <LogBody text={logQuery.data} />}
    </details>
  );
}
