import { useMemo, useState, type JSX } from "react";

import { Button } from "@/components/ui/button";
import { type LogEntry, LogKind, readLogEntries } from "@/features/logs/utils/full-log";
import { removeRunnerFolder } from "@/utils/runner-path";
import styles from "./full-log-view.module.css";

const VISIBLE_LINES: number = 5;

interface LogBodyProps {
  text: string;
  limit: number;
  compact: boolean;
  wrap: boolean;
}

export function LogBody({ text, limit, compact, wrap }: LogBodyProps): JSX.Element {
  const entries: LogEntry[] = useMemo((): LogEntry[] => readLogEntries(removeRunnerFolder(text)), [text]);
  const hiddenCount: number = Math.max(0, entries.length - limit);
  return (
    <>
      {hiddenCount > 0 ? (
        <p className={styles.note}>
          앞의 {hiddenCount}개 항목은 줄이고 마지막 {limit}개만 보여요. 전체는 다운로드해서 보세요.
        </p>
      ) : (
        <></>
      )}
      <div className={styles.terminal} data-wrap={wrap ? undefined : "false"}>
        {entries.slice(hiddenCount).map(
          (entry: LogEntry, index: number): JSX.Element => (
            <LogEntryView key={hiddenCount + index} entry={entry} compact={compact} />
          ),
        )}
      </div>
    </>
  );
}

function LogEntryView({ entry, compact }: { entry: LogEntry; compact: boolean }): JSX.Element {
  if (entry.kind === LogKind.RESULT) {
    return <LogOutput entry={entry} compact={compact} />;
  }
  const isTitleCut: boolean = compact && entry.kind === LogKind.TOOL && entry.title.includes("\n");
  const title: string = isTitleCut ? `${entry.title.split("\n")[0]} …` : entry.title;
  return (
    <div className={styles.entry} data-kind={entry.kind} data-error={entry.isError ? "true" : undefined}>
      <div className={styles.head}>
        <span className={styles.dot} aria-hidden="true">
          ⏺
        </span>
        <span className={styles.title}>{title}</span>
      </div>
      {entry.body !== "" ? <LogOutput entry={entry} compact={compact} /> : <></>}
    </div>
  );
}

function LogOutput({ entry, compact }: { entry: LogEntry; compact: boolean }): JSX.Element {
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const lines: string[] = entry.body.split("\n");
  const visibleCount: number = compact ? 1 : VISIBLE_LINES;
  const canHide: boolean = !isExpanded && (compact || !entry.isDiff);
  const hiddenCount: number = canHide ? Math.max(0, lines.length - visibleCount) : 0;
  const shownLines: string[] = lines.slice(0, lines.length - hiddenCount);
  return (
    <div className={styles.output} data-error={entry.isError ? "true" : undefined}>
      <span className={styles.elbow} aria-hidden="true">
        ⎿
      </span>
      <div className={styles.lines}>
        {entry.isDiff && hiddenCount > 0 ? (
          <div className={styles.line}>{makeDiffCountText(lines)}</div>
        ) : (
          shownLines.map(
            (line: string, index: number): JSX.Element => (
              <div key={index} className={styles.line} data-diff={entry.isDiff ? findDiffKind(line) : undefined}>
                {line}
              </div>
            ),
          )
        )}
        {hiddenCount > 0 ? (
          <Button className={styles.more} onClick={(): void => setIsExpanded(true)}>
            … {hiddenCount}줄 더 보기
          </Button>
        ) : (
          <></>
        )}
      </div>
    </div>
  );
}

function makeDiffCountText(lines: readonly string[]): string {
  const addedCount: number = lines.filter((line: string): boolean => findDiffKind(line) === "added").length;
  const removedCount: number = lines.filter((line: string): boolean => findDiffKind(line) === "removed").length;
  return `+${addedCount} −${removedCount}줄 바꿈`;
}

function findDiffKind(line: string): string | undefined {
  if (line.startsWith("+ ")) {
    return "added";
  }
  if (line.startsWith("- ")) {
    return "removed";
  }
  return undefined;
}
