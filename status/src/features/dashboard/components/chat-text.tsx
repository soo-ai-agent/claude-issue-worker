import { useQuery } from "@tanstack/react-query";
import type { JSX, MouseEvent, ReactNode } from "react";

import { markdownQueryKeys, renderMarkdown } from "@/api/markdown";
import { REPOSITORY } from "@/config/dashboard";
import styles from "@styles/features/dashboard/components/chat-text.module.css";

// HTML 로 넣지 않고 `코드` 와 **굵게** 만 그린다. GitHub 이 마크다운을 그리기 전이나 못 그렸을 때 쓴다
const INLINE: RegExp = /(`[^`\n]+`|\*\*[^*\n]+\*\*)/g;

export function inlineParts(text: string): ReactNode[] {
  return text.split(INLINE).filter((part: string) => part !== "").map((part: string, index: number) => {
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return <code key={index}>{part.slice(1, -1)}</code>;
    }
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    }
    return part;
  });
}

/**
 * 답 안의 링크를 열 주소입니다. 대시보드를 떠나지 않게 새 탭으로 엽니다.
 * `src/a.ts` 같은 상대 링크는 저장소 파일로 잇고, `#각주` 같은 문서 안 링크는 해시 라우터를 건드리므로 열지 않습니다.
 */
export function linkTarget(href: string): string | null {
  if (href.startsWith("#")) {
    return null;
  }
  const url: URL = new URL(href, `https://github.com/${REPOSITORY}/blob/HEAD/`);
  return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
}

function openLink(event: MouseEvent<HTMLDivElement>): void {
  const href: string | null | undefined = (event.target as Element).closest("a")?.getAttribute("href");
  if (href === null || href === undefined) {
    return;
  }
  event.preventDefault();
  const target: string | null = linkTarget(href);
  if (target !== null) {
    window.open(target, "_blank", "noopener,noreferrer");
  }
}

/** 에이전트 답을 마크다운으로 그립니다. 그리는 동안과 실패했을 때는 줄바꿈을 살린 글로 보입니다. */
export function ChatText({ text }: { readonly text: string }): JSX.Element {
  const htmlQuery = useQuery({
    queryKey: markdownQueryKeys.html(text),
    queryFn: () => renderMarkdown(text),
    staleTime: Infinity,
    retry: 1,
  });
  if (htmlQuery.isSuccess) {
    // GitHub 이 걸러 낸 HTML 이다. 파일 미리보기, 브레인 노트와 같은 방식이다
    return <div className={styles.markdown} onClick={openLink} dangerouslySetInnerHTML={{ __html: htmlQuery.data }} />;
  }
  return <span className={styles.plain}>{inlineParts(text)}</span>;
}
