import { useQuery } from "@tanstack/react-query";
import { useDeferredValue, useMemo, useState } from "react";

import { countErrorLines, filterLines, makeLogLines, parseLog } from "@/features/logs/utils/logs";
import {
  pickLastSections,
  splitSections,
  removeRemoteNotices,
} from "@/features/logs/utils/sections";
import { getLogFilePath, logTextOptions } from "@/lib/github/logs";
import { removeRunnerFolder } from "@/utils/runner-path";
import type { LogLine, LogSection } from "@/features/logs/types";
import type { LogFile } from "@/types/shared";

// ponytail: 5MB 로그를 줄마다 모두 그리면 화면이 멈춰서 마지막 줄만 그린다
export const MAX_SHOWN_LINES = 3000;

interface ParsedRunLog {
  allLines: LogLine[];
  errorCount: number;
  sections: LogSection[];
}

export interface RunLogResult {
  status: "success";
  text: string;
  query: string;
  errorsOnly: boolean;
  changeQuery: (query: string) => void;
  changeErrorsOnly: (errorsOnly: boolean) => void;
  isFiltering: boolean;
  lineCount: number;
  errorCount: number;
  shownCount: number;
  lines: LogLine[];
  sections: LogSection[];
  isCut: boolean;
}

export type RunLogView = { status: "pending" } | { status: "error"; error: Error } | RunLogResult;

function parseRunLog(text: string): ParsedRunLog {
  const { lines } = parseLog(text);
  const allLines = removeRemoteNotices(makeLogLines(lines.map(removeRunnerFolder)));
  return {
    allLines,
    errorCount: countErrorLines(allLines),
    sections: pickLastSections(splitSections(allLines), MAX_SHOWN_LINES),
  };
}

export function useRunLog(file: LogFile): RunLogView {
  const textQuery = useQuery(logTextOptions(getLogFilePath(file, "log")));
  const [query, setQuery] = useState("");
  const [errorsOnly, setErrorsOnly] = useState(false);
  const deferredQuery = useDeferredValue(query);
  const parsed = useMemo(
    () => (textQuery.data === undefined ? null : parseRunLog(textQuery.data)),
    [textQuery.data],
  );
  const shown = useMemo(
    (): LogLine[] =>
      parsed === null ? [] : filterLines(parsed.allLines, deferredQuery, errorsOnly),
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
  const isFiltering = deferredQuery.trim() !== "" || errorsOnly;
  return {
    status: "success",
    text: textQuery.data,
    query,
    errorsOnly,
    changeQuery: setQuery,
    changeErrorsOnly: setErrorsOnly,
    isFiltering,
    lineCount: parsed.allLines.length,
    errorCount: parsed.errorCount,
    shownCount: shown.length,
    lines: isFiltering ? shown.slice(-MAX_SHOWN_LINES) : [],
    sections: isFiltering ? [] : parsed.sections,
    isCut: shown.length > MAX_SHOWN_LINES,
  };
}
