import type { UseQueryResult } from "@tanstack/react-query";
import { useState } from "react";

import { useGetBranchHead } from "@/features/editor/hooks/use-get-branch-head";
import { codeRefOfIssue } from "@/features/editor/utils/code-ref";
import type { IssueDetail } from "@/types/issue-detail";

interface MovedRef {
  readonly from: string;
  readonly to: string;
}

export interface CodeRefView {
  // 화면이 보여 주는 커밋. 아직 모르면 빈 글자(파일 목록을 읽지 않는다)
  readonly codeRef: string;
  readonly headQuery: UseQueryResult<string | null, Error>;
  // 이번에 연 화면에서 커밋을 올린 적이 있는지
  readonly hasMoved: boolean;
  readonly moveTo: (sha: string) => void;
}

/** 화면이 보여 줄 커밋을 정합니다. 이슈는 이슈 정보가 가리키는 커밋을, 기본 브랜치는 그 브랜치의 머리 커밋을 봐요. */
export function useCodeRef(branch: string, detail: IssueDetail | null): CodeRefView {
  // 방금 올린 커밋. 이슈를 다시 읽어 새 커밋이 보일 때까지, 올리기 전 커밋 대신 이 커밋을 보여 준다
  const [moved, setMoved] = useState<MovedRef | null>(null);
  const headQuery: UseQueryResult<string | null, Error> = useGetBranchHead(branch, detail === null || detail.issue.state === "open");
  const detailRef: string = detail === null ? headQuery.data ?? "" : codeRefOfIssue(detail);

  function moveTo(sha: string): void {
    setMoved({ from: detailRef, to: sha });
  }

  return {
    codeRef: moved !== null && moved.from === detailRef ? moved.to : detailRef,
    headQuery: headQuery,
    hasMoved: moved !== null,
    moveTo: moveTo,
  };
}
