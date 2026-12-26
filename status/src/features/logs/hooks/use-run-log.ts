import type { UseQueryResult } from "@tanstack/react-query";
import { useDeferredValue, useMemo, useState } from "react";

import { useGetLogText } from "@/features/logs/hooks/use-get-log-text";
import type { LogLine } from "@/features/logs/types/log-line";
import { countErrorLines, filterLines, makeLogLines, parseLog, type ParsedLog } from "@/features/logs/utils/logs";
import { pickLastSections, splitSections, removeRemoteNotices } from "@/features/logs/utils/sections";
import type { LogSection } from "@/features/logs/types/log-section";
import { getLogFilePath } from "@/lib/github/logs";
import type { LogFile } from "@/types/log-file";
import { removeRunnerFolder } from "@/utils/runner-path";

// ponytail: 5MB 로그를 줄마다 모두 그리면 화면이 멈춰서 마지막 줄만 그린다
export const MAX_SHOWN_LINES: number = 3000;

interface ParsedRunLog {
  readonly allLines: LogLine[];
  readonly errorCount: number;
  readonly sections: LogSection[];
}

export interface RunLogResult {
  readonly status: "success";
  readonly text: string;
  readonly query: string;
  readonly errorsOnly: boolean;
  readonly changeQuery: (query: string) => void;
  readonly changeErrorsOnly: (errorsOnly: boolean) => void;
  readonly isFiltering: boolean;
  readonly lineCount: number;
  readonly errorCount: number;
  readonly shownCount: number;
  readonly lines: readonly LogLine[];
  readonly sections: readonly LogSection[];
  readonly isCut: boolean;
}

export type RunLogView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | RunLogResult;

function parseRunLog(text: string): ParsedRunLog {
  const { lines }: ParsedLog = parseLog(text);
  const allLines: LogLine[] = removeRemoteNotices(makeLogLines(lines.map(removeRunnerFolder)));
  return {
    allLines: allLines,
    errorCount: countErrorLines(allLines),
    sections: pickLastSections(splitSections(allLines), MAX_SHOWN_LINES),
  };
}

export function useRunLog(file: LogFile): RunLogView {
  const textQuery: UseQueryResult<string, Error> = useGetLogText(getLogFilePath(file, "log"));
  const [query, setQuery] = useState<string>("");
  const [errorsOnly, setErrorsOnly] = useState<boolean>(false);
  const deferredQuery: string = useDeferredValue(query);
  const parsed: ParsedRunLog | null = useMemo(
    (): ParsedRunLog | null => (textQuery.data === undefined ? null : parseRunLog(textQuery.data)),
    [textQuery.data],
  );
  const shown: LogLine[] = useMemo(
    (): LogLine[] => (parsed === null ? [] : filterLines(parsed.allLines, deferredQuery, errorsOnly)),
    [parsed, deferredQuery, errorsOnly],
  );

  if (textQuery.isPending) {
    return { status: "pending" };
  }
  if (textQuery.isError) {
    return { status: "error", error: textQuery.error };
  }
  if (parsed === null) {
    return { status: "pending" };
  }
  const isFiltering: boolean = deferredQuery.trim() !== "" || errorsOnly;
  return {
    status: "success",
    text: textQuery.data,
    query: query,
    errorsOnly: errorsOnly,
    changeQuery: setQuery,
    changeErrorsOnly: setErrorsOnly,
    isFiltering: isFiltering,
    lineCount: parsed.allLines.length,
    errorCount: parsed.errorCount,
    shownCount: shown.length,
    lines: isFiltering ? shown.slice(-MAX_SHOWN_LINES) : [],
    sections: isFiltering ? [] : parsed.sections,
    isCut: shown.length > MAX_SHOWN_LINES,
  };
}
