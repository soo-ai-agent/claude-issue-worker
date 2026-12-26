import type { JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { MarkdownFile } from "@/components/ui/markdown-file";
import { type TextPreviewView, useTextPreview } from "@/features/workspace/hooks/use-text-preview";
import { isMarkdownPath } from "@/features/workspace/utils/file-tree";
import { githubFileUrl } from "@/lib/github/contents";
import styles from "./workspace-files.module.css";

interface TextPreviewProps {
  readonly branch: string;
  readonly path: string;
  // 나무 목록이 알려 준 파일 크기(바이트). 모르면 null
  readonly size: number | null;
}

/** 글 파일 하나를 읽어 보여 줍니다. 마크다운은 그려서, 나머지는 원문으로 보여요. */
export function TextPreview({branch, path, size}: TextPreviewProps): JSX.Element {
  const view: TextPreviewView = useTextPreview(branch, path);
  if (view.status === "pending") {
    return <QueryLoading />;
  }
  if (view.status === "missing") {
    return <EmptyState compact title="이 파일을 찾지 못했어요." description="지워졌거나 이름이 바뀌었을 수 있어요. 파일 목록에서 다시 골라 주세요." />;
  }
  if (view.status === "error") {
    return <QueryErrorNotice error={view.error} />;
  }
  if (view.text === "") {
    // 크기가 있는데 내용이 비어 오면 여기서 그리지 못한 것이다. 빈 파일이라고 하지 않고 GitHub 으로 보낸다
    return size === null || size === 0
      ? <EmptyState compact title="빈 파일이에요." />
      : (
        <EmptyState
          compact
          title="여기서는 내용을 보여 줄 수 없어요."
          description={<a href={githubFileUrl(branch, path)} target="_blank" rel="noopener noreferrer">GitHub 에서 보기(새 탭)</a>}
        />
      );
  }
  if (isMarkdownPath(path)) {
    return <MarkdownFile text={view.text} />;
  }
  return <pre className={styles.code}>{view.text}</pre>;
}
