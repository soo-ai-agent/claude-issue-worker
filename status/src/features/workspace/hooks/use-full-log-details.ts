import type { UseQueryResult } from "@tanstack/react-query";
import { useState } from "react";

import { useGetFullLog } from "@/features/workspace/hooks/use-get-full-log";

export interface LoadedLog {
  readonly text: string | null;
}

export interface FullLogDetailsView {
  readonly changeOpen: (isOpen: boolean) => void;
  readonly isLoading: boolean;
  readonly isFailed: boolean;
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
