// Claude 실행 기록을 터미널처럼 보여 준다. ⏺ 옆에 한 일을, 그 아래 ⎿ 옆에 결과를 적는다
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { type LogEntry, LogKind, readLogEntries } from "@/features/workspace/utils/full-log";
import { removeRunnerFolder } from "@/utils/runner-path";
import styles from "./full-log-view.module.css";

const VISIBLE_LINES = 5;

interface LogBodyProps {
  // 기록 파일이 없으면 null
  text: string | null;
  // 적으면 마지막 몇 개만 보인다
  limit?: number;
  compact?: boolean;
  wrap?: boolean;
}

export function LogBody({ text, limit, compact = false, wrap = true }: LogBodyProps) {
  const entries = useMemo(
    () => (text === null ? [] : readLogEntries(removeRunnerFolder(text))),
    [text],
  );
  if (text === null) {
    return (
      <p className={styles.note}>
        이 차례는 전체 기록이 없어요. 중간에 멈췄거나 기록 기능이 생기기 전에 돈 실행이에요.
      </p>
    );
  }
  const hiddenCount = limit === undefined ? 0 : Math.max(0, entries.length - limit);
  return (
    <>
      {hiddenCount > 0 && (
        <p className={styles.note}>
          앞의 {hiddenCount}개 항목은 줄이고 마지막 {limit}개만 보여요. 전체는 다운로드해서 보세요.
        </p>
      )}
      <div className={styles.terminal} data-wrap={wrap ? undefined : "false"}>
        {entries.slice(hiddenCount).map((entry, index) => (
          <LogEntryView key={hiddenCount + index} entry={entry} compact={compact} />
        ))}
      </div>
    </>
  );
}

function LogEntryView({ entry, compact }: { entry: LogEntry; compact: boolean }) {
  if (entry.kind === LogKind.RESULT) {
    return <LogOutput entry={entry} compact={compact} />;
  }
  // 간단히 볼 때는 여러 줄 명령의 첫 줄만 보인다
  const isTitleCut = compact && entry.kind === LogKind.TOOL && entry.title.includes("\n");
  const title = isTitleCut ? `${entry.title.split("\n")[0]} …` : entry.title;
  return (
    <div
      className={styles.entry}
      data-kind={entry.kind}
      data-error={entry.isError ? "true" : undefined}
    >
      <div className={styles.head}>
        <span className={styles.dot} aria-hidden="true">
          ⏺
        </span>
        <span className={styles.title}>{title}</span>
      </div>
      {entry.body !== "" && <LogOutput entry={entry} compact={compact} />}
    </div>
  );
}

// 길면 앞의 몇 줄만 보이고, 「더 보기」를 누르면 모두 보인다
function LogOutput({ entry, compact }: { entry: LogEntry; compact: boolean }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const lines = entry.body.split("\n");
  const visibleCount = compact ? 1 : VISIBLE_LINES;
  // 파일을 고친 내용은 간단히 볼 때만 줄인다
  const canHide = !isExpanded && (compact || !entry.isDiff);
  const hiddenCount = canHide ? Math.max(0, lines.length - visibleCount) : 0;
  const shownLines = lines.slice(0, lines.length - hiddenCount);
  return (
    <div className={styles.output} data-error={entry.isError ? "true" : undefined}>
      <span className={styles.elbow} aria-hidden="true">
        ⎿
      </span>
      <div className={styles.lines}>
        {entry.isDiff && hiddenCount > 0 ? (
          <div className={styles.line}>{makeDiffCountText(lines)}</div>
        ) : (
          shownLines.map((line, index) => (
            <div
              key={index}
              className={styles.line}
              data-diff={entry.isDiff ? findDiffKind(line) : undefined}
            >
              {line}
            </div>
          ))
        )}
        {hiddenCount > 0 && (
          <Button className={styles.more} onClick={() => setIsExpanded(true)}>
            … {hiddenCount}줄 더 보기
          </Button>
        )}
      </div>
    </div>
  );
}

function makeDiffCountText(lines: string[]): string {
  const addedCount = lines.filter((line) => findDiffKind(line) === "added").length;
  const removedCount = lines.filter((line) => findDiffKind(line) === "removed").length;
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
