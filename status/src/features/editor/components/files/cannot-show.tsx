import type { JSX } from "react";

import { EmptyState } from "@/components/ui/empty-state";
import { githubFileUrl } from "@/lib/github/contents";

/** 여기서 그릴 수 없는 파일을 GitHub 으로 보냅니다. */
export function CannotShow({codeRef, path}: { codeRef: string; path: string }): JSX.Element {
  return (
    <EmptyState
      compact
      title="여기서는 이 파일을 보여 줄 수 없어요."
      description={<>글이 아니거나 너무 큰 파일이에요. <a href={githubFileUrl(codeRef, path)} target="_blank" rel="noopener noreferrer">GitHub 에서 보기(새 탭)</a></>}
    />
  );
}
