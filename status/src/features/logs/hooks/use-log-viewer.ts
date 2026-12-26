import type { UseQueryResult } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";

import { useGetLogs } from "@/features/logs/hooks/use-get-logs";
import { LogViewKind } from "@/features/logs/types/log-view-kind";
import { type RunKey, parseRunKey } from "@/features/logs/utils/logs";
import type { LogFile } from "@/types/log-file";
import type { LogList } from "@/types/log-list";

export type LogViewerView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  // file 이 null 이면 주소가 가리키는 로그가 목록에 없어요
  | { readonly status: "success"; readonly file: LogFile | null; readonly view: LogViewKind };

/**
 * 주소가 가리키는 로그 파일과 지금 탭을 정해요.
 *
 * @param role - 주소의 역할 키.
 * @param runKey - 주소의 "<실행 id>-<시도>".
 */
export function useLogViewer(role: string, runKey: string): LogViewerView {
  const [searchParams]: ReturnType<typeof useSearchParams> = useSearchParams();
  const logsQuery: UseQueryResult<LogList, Error> = useGetLogs();

  // 아직 받는 중이다
  if (logsQuery.isPending) {
    return { status: "pending" };
  }
  // 한 번도 받지 못하고 실패했다
  if (logsQuery.isLoadingError) {
    return { status: "error", error: logsQuery.error };
  }
  const key: RunKey | null = parseRunKey(runKey);
  const file: LogFile | null = logsQuery.data.files.find((found: LogFile): boolean =>
    found.role === role && found.runId === key?.runId && found.attempt === key?.attempt) ?? null;
  // Claude 대화가 없는 로그는 주소에 view=claude 가 있어도 실행 로그를 보여요
  const view: LogViewKind = file?.hasJsonl === true && searchParams.get("view") === LogViewKind.Claude ? LogViewKind.Claude : LogViewKind.Log;
  return { status: "success", file: file, view: view };
}
