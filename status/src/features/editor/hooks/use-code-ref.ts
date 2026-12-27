import { branchHeadOptions } from "@/features/editor/api/commit";
import { useQuery } from "@tanstack/react-query";
import type { UseQueryResult } from "@tanstack/react-query";
import { useState } from "react";

import { getIssueCodeRef } from "@/features/editor/utils/code-ref";
import type { IssueDetail } from "@/types/shared";

interface MovedRef {
  from: string;
  to: string;
}

export interface CodeRefView {
  codeRef: string;
  headQuery: UseQueryResult<string | null, Error>;
  hasMoved: boolean;
  moveTo: (sha: string) => void;
}

export function useCodeRef(branch: string, detail: IssueDetail | null): CodeRefView {
  const [moved, setMoved] = useState<MovedRef | null>(null);
  const headQuery = useQuery(
    branchHeadOptions(branch, detail === null || detail.issue.state === "open"),
  );
  const loadedRef = detail === null ? (headQuery.data ?? "") : getIssueCodeRef(detail);

  function moveTo(sha: string) {
    setMoved({ from: loadedRef, to: sha });
  }

  return {
    codeRef: moved !== null && moved.from === loadedRef ? moved.to : loadedRef,
    headQuery,
    hasMoved: moved !== null,
    moveTo,
  };
}
