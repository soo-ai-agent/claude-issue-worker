import type { UseQueryResult } from "@tanstack/react-query";
import { useDeferredValue, useMemo, useState } from "react";

import { useGetLogText } from "@/features/logs/hooks/use-get-log-text";
import type { LogLine } from "@/features/logs/types/log-line";
import { countErrorLines, filterLines, logLines, parseLog, type ParsedLog } from "@/features/logs/utils/logs";
import { lastSections, splitSections, tidyRemoteLines } from "@/features/logs/utils/sections";
import type { LogSection } from "@/features/logs/types/log-section";
import { logPathOf } from "@/lib/github/logs";
import type { LogFile } from "@/types/log-file";
import { shortenRunnerPath } from "@/utils/runner-path";

// ponytail: 5MB 로그를 줄마다 그리면 화면이 멈춘다. 그 넘는 줄은 찾기로 좁히거나 내려받아 본다
export const MAX_SHOWN_LINES: number = 3000;

/** 원문을 한 번 나눈 결과입니다. */
interface ParsedRunLog {
  readonly all: LogLine[];
  readonly errorCount: number;
  readonly sections: LogSection[];
}

export type RunLogView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | {
    readonly status: "success";
    // 내려받을 원문. 러너 경로를 줄이지 않은 그대로예요
    readonly text: string;
    readonly query: string;
    readonly errorsOnly: boolean;
    readonly changeQuery: (query: string) => void;
    readonly changeErrorsOnly: (errorsOnly: boolean) => void;
    // 찾을 말이나 「오류만 보기」로 거르는 중인지
    readonly isFiltering: boolean;
    readonly lineCount: number;
    readonly errorCount: number;
    // 거른 뒤 남은 줄 수
    readonly shownCount: number;
    // 거를 때 그릴 줄. 마지막 MAX_SHOWN_LINES 줄까지예요. 거르지 않으면 비어 있어요
    readonly lines: readonly LogLine[];
    // 거르지 않을 때 그릴 구획. 거르면 비어 있어요
    readonly sections: readonly LogSection[];
    // 남은 줄이 MAX_SHOWN_LINES 를 넘어 앞을 잘랐는지
    readonly isCut: boolean;
  };

export function useRunLog(file: LogFile): RunLogView {
  const textQuery: UseQueryResult<string, Error> = useGetLogText(logPathOf(file, "log"));
  const [query, setQuery] = useState<string>("");
  const [errorsOnly, setErrorsOnly] = useState<boolean>(false);
  // 5MB 로그는 10만 줄쯤 된다. 나누고 분류하는 건 텍스트마다 한 번, 거르기는 입력보다 늦게 한다
  const deferredQuery: string = useDeferredValue(query);
  const parsed: ParsedRunLog | null = useMemo((): ParsedRunLog | null => {
    if (textQuery.data === undefined) {
      return null;
    }
    const { lines }: ParsedLog = parseLog(textQuery.data);
    // 러너 경로를 줄 텍스트에서 바로 떼요. 그래야 찾기("src/cart.js")와 보이는 글자가 같아요. 다운로드는 원문 그대로예요
    const all: LogLine[] = tidyRemoteLines(logLines(lines.map(shortenRunnerPath)));
    return {
      all: all,
      errorCount: countErrorLines(all),
      // 전체로 나눈 뒤 뒤에서 자르니 호출 번호가 이어지고, 잘린 구획엔 표시가 붙어요
      sections: lastSections(splitSections(all), MAX_SHOWN_LINES),
    };
  }, [textQuery.data]);
  const shown: LogLine[] = useMemo(
    (): LogLine[] => (parsed === null ? [] : filterLines(parsed.all, deferredQuery, errorsOnly)),
    [parsed, deferredQuery, errorsOnly],
  );

  // 아직 받는 중이다
  if (textQuery.isPending) {
    return { status: "pending" };
  }
  // 로그는 한 번만 읽어 다시 받기가 없다. 실패는 모두 첫 조회의 실패다
  if (textQuery.isError) {
    return { status: "error", error: textQuery.error };
  }
  // 원문은 받았고 나누는 일만 남았다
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
    lineCount: parsed.all.length,
    errorCount: parsed.errorCount,
    shownCount: shown.length,
    // 거를 때는 맞는 줄만 평평하게, 아니면 구획으로 나눠 접을 수 있게
    lines: isFiltering ? shown.slice(-MAX_SHOWN_LINES) : [],
    sections: isFiltering ? [] : parsed.sections,
    isCut: shown.length > MAX_SHOWN_LINES,
  };
}
