import { useMemo } from "react";

import { type LogEntry, logEntries } from "@/features/workspace/utils/full-log";
import { shortenRunnerPath } from "@/utils/runner-path";

/** 그릴 기록 항목 하나입니다. id 는 전체 기록에서의 차례예요. */
export interface LogRow {
  readonly id: number;
  readonly entry: LogEntry;
}

/** 터미널 모양으로 그릴 기록입니다. hiddenCount 는 앞에서 줄인 항목 수예요. */
export interface LogBodyView {
  readonly rows: readonly LogRow[];
  readonly hiddenCount: number;
}

const NO_ENTRIES: LogEntry[] = [];

/**
 * @param text - stream-json 원문. 기록이 없으면 null.
 * @param limit - 주면 마지막 limit 개 항목만 남깁니다.
 */
export function useLogBody(text: string | null, limit: number | null): LogBodyView {
  // 기록은 1MB 가 넘을 수 있어 줄마다 JSON 을 읽는 일이 눈에 띄게 느리다. 「더 보기」를 누를 때마다 되풀이하지 않게 원문이 바뀔 때만 읽는다
  // ponytail: 러너 경로는 JSON 을 읽기 전에 원문에서 뗀다. 앞부분만 지우니 따옴표·이스케이프는 그대로예요
  const entries: LogEntry[] = useMemo((): LogEntry[] => (text === null ? NO_ENTRIES : logEntries(shortenRunnerPath(text))), [text]);
  const hiddenCount: number = limit === null ? 0 : Math.max(0, entries.length - limit);
  return {
    rows: entries.slice(hiddenCount).map((entry: LogEntry, index: number): LogRow => ({ id: hiddenCount + index, entry: entry })),
    hiddenCount: hiddenCount,
  };
}
