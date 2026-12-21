import type { UseQueryResult } from "@tanstack/react-query";
import { type JSX, type SyntheticEvent, useMemo, useState } from "react";

import { shortenRunnerPath } from "@/features/logs/utils/paths";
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

/**
 * ⎿ 아래 줄들입니다. diff 가 아니면 VISIBLE_LINES 줄 넘는 부분을 접어 둡니다.
 * compact 면 첫 줄만 보여요. diff 는 첫 줄 대신 바뀐 줄 수를 보여요(첫 줄이 지운 줄이면 헷갈려요).
 */
function Output({ entry, compact }: { entry: LogEntry; compact: boolean }): JSX.Element {
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const all: string[] = entry.body.split("\n");
  const lines: string[] = compact && entry.isDiff && !isExpanded && all.length > 1 ? [diffCount(all)] : all;
  const visible: number = compact ? 1 : VISIBLE_LINES;
  const hidden: number = (entry.isDiff && !compact) || isExpanded ? 0 : Math.max(0, all.length - visible);
  const shown: string[] = hidden === 0 ? lines : lines.slice(0, visible);
  return (
    <div className={styles.output} data-error={entry.isError ? "true" : undefined}>
      <span className={styles.elbow} aria-hidden="true">⎿</span>
      <div className={styles.lines}>
        {shown.map((line: string, index: number) => (
          <div key={index} className={styles.line} data-diff={entry.isDiff && lines === all ? diffKind(line) : undefined}>{line}</div>
        ))}
        {hidden === 0
          ? null
          : (
            <button type="button" className={styles.more} onClick={(): void => setIsExpanded(true)}>
              … {hidden}줄 더 보기
            </button>
          )}
      </div>
    </div>
  );
}

/** diff 를 접었을 때 한 줄. 예: "+3 −1줄 바꿈" */
function diffCount(lines: readonly string[]): string {
  const added: number = lines.filter((line: string) => diffKind(line) === "added").length;
  const removed: number = lines.filter((line: string) => diffKind(line) === "removed").length;
  return `+${added} −${removed}줄 바꿈`;
}

function Entry({ entry, compact }: { entry: LogEntry; compact: boolean }): JSX.Element {
  if (entry.kind === LogKind.RESULT) {
    return <Output entry={entry} compact={compact} />;
  }
  return (
    <div className={styles.entry} data-kind={entry.kind} data-error={entry.isError ? "true" : undefined}>
      <div className={styles.head}>
        <span className={styles.dot} aria-hidden="true">⏺</span>
        {/* 접을 때 여러 줄 도구 입력(heredoc Bash)은 첫 줄만. Claude 의 말은 그대로 */}
        <span className={styles.title}>{compact && entry.kind === LogKind.TOOL && entry.title.includes("\n") ? `${entry.title.split("\n")[0]} …` : entry.title}</span>
      </div>
      {entry.body === "" ? null : <Output entry={entry} compact={compact} />}
    </div>
  );
}

/**
 * stream-json 원문을 터미널 모양으로 그립니다. 로그 화면의 「Claude 대화」도 이걸 씁니다.
 *
 * @param limit - 주면 마지막 limit 개 항목만 그립니다. 긴 실행의 대화를 한 번에 그리면 탭이 멈춰요.
 * @param compact - 도구 결과와 diff 를 첫 줄만 보여 줍니다. 로그 화면이 켜요.
 * @param wrap - 끄면 긴 줄을 … 로 잘라 한 줄씩 보여 줍니다. 대화로 작업 화면은 지금처럼 켠 채로 둬요.
 */
export function LogBody({ text, limit, compact = false, wrap = true }: { text: string | null; limit?: number; compact?: boolean; wrap?: boolean }): JSX.Element {
  // ponytail: 러너 경로는 JSON 을 읽기 전에 원문에서 뗀다. 앞부분만 지우니 따옴표·이스케이프는 그대로예요
  const entries: LogEntry[] = useMemo(() => (text === null ? [] : logEntries(shortenRunnerPath(text))), [text]);
  if (text === null) {
    return <p className={styles.note}>이 차례는 전체 기록이 없어요. 중간에 멈췄거나 기록 기능이 생기기 전에 돈 실행이에요.</p>;
  }
  const hidden: number = limit === undefined ? 0 : Math.max(0, entries.length - limit);
  return (
    <>
      {hidden === 0 ? null : <p className={styles.note}>앞의 {hidden}개 항목은 줄이고 마지막 {limit}개만 보여요. 전체는 다운로드해서 보세요.</p>}
      <div className={styles.terminal} data-wrap={wrap ? undefined : "false"}>
        {entries.slice(hidden).map((entry: LogEntry, index: number) => <Entry key={hidden + index} entry={entry} compact={compact} />)}
      </div>
    </>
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
