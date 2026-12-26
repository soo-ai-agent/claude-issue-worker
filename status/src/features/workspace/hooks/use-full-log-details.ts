import type { UseQueryResult } from "@tanstack/react-query";
import { useState } from "react";

import { useGetFullLog } from "@/features/workspace/hooks/use-get-full-log";

/** 받은 전체 기록입니다. 기록이 생기기 전에 끝난 차례면 text 가 null 이에요. */
export interface LoadedLog {
  readonly text: string | null;
}

/** 「전체 기록」 칸이 그릴 값입니다. 펼쳤을 때만 읽어요. */
export interface FullLogDetailsView {
  readonly changeOpen: (isOpen: boolean) => void;
  readonly isLoading: boolean;
  readonly isFailed: boolean;
  // 받은 기록. 아직 받지 못했으면 null
  readonly loaded: LoadedLog | null;
}

export function useFullLogDetails(workspaceName: string, threadId: string, run: number): FullLogDetailsView {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const logQuery: UseQueryResult<string | null, Error> = useGetFullLog(workspaceName, threadId, run, isOpen);
  return {
    changeOpen: setIsOpen,
    isLoading: logQuery.isPending && isOpen,
    isFailed: logQuery.isError,
    loaded: logQuery.data === undefined ? null : { text: logQuery.data },
  };
}
