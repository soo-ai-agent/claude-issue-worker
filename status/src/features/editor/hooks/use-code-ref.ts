import type { UseQueryResult } from "@tanstack/react-query";
import { useState } from "react";

import { useGetBranchHead } from "@/features/editor/hooks/use-get-branch-head";
import { getIssueCodeRef } from "@/features/editor/utils/code-ref";
import type { IssueDetail } from "@/types/issue-detail";

interface MovedRef {
  readonly from: string;
  readonly to: string;
}

export interface CodeRefView {
  readonly codeRef: string;
  readonly headQuery: UseQueryResult<string | null, Error>;
  readonly hasMoved: boolean;
  readonly moveTo: (sha: string) => void;
}

export function useCodeRef(branch: string, detail: IssueDetail | null): CodeRefView {
  const [moved, setMoved] = useState<MovedRef | null>(null);
  const headQuery: UseQueryResult<string | null, Error> = useGetBranchHead(branch, detail === null || detail.issue.state === "open");
  const loadedRef: string = detail === null ? headQuery.data ?? "" : getIssueCodeRef(detail);

  function moveTo(sha: string): void {
    setMoved({ from: loadedRef, to: sha });
  }

  return {
    codeRef: moved !== null && moved.from === loadedRef ? moved.to : loadedRef,
    headQuery: headQuery,
    hasMoved: moved !== null,
    moveTo: moveTo,
  };
}
