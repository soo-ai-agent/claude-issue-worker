import type { JSX } from "react";
import { EmptyState } from "@/components/ui/empty-state";
import { getGitHubFileUrl } from "@/lib/github/contents";

export function CannotShow({ codeRef, path }: { codeRef: string; path: string }): JSX.Element {
  return (
    <EmptyState
      compact
      title="여기서는 이 파일을 보여 줄 수 없어요."
      description={
        <>
          글이 아니거나 너무 큰 파일이에요.{" "}
          <a href={getGitHubFileUrl(codeRef, path)} target="_blank" rel="noopener noreferrer">
            GitHub 에서 보기(새 탭)
          </a>
        </>
      }
    />
  );
}
