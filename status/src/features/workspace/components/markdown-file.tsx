import type { JSX } from "react";

import { MarkdownView } from "@/components/ui/markdown";
import { NoValue } from "@/components/ui/no-value";
import { type MarkdownParts, splitFrontmatter } from "@/features/workspace/utils/workspace";
import styles from "@styles/features/workspace/components/markdown-file.module.css";

/**
 * 저장소의 .md 파일 하나를 읽기 좋게 그립니다. SKILL.md 처럼 머리말이 있으면 표 대신 이름과 값 목록으로 먼저 보여 줍니다.
 */
export function MarkdownFile({ text }: { text: string }): JSX.Element {
  const parts: MarkdownParts = splitFrontmatter(text);
  return (
    <div className={styles.file}>
      {parts.properties.length === 0
        ? null
        : (
          <dl className={styles.properties} aria-label="머리말">
            {parts.properties.map(([key, value]: readonly [string, string]) => (
              <div key={key} className={styles.property}>
                <dt>{key}</dt>
                <dd>{value === "" ? <NoValue /> : <MarkdownView inline text={value} />}</dd>
              </div>
            ))}
          </dl>
        )}
      {parts.body.trim() === ""
        ? <p className={styles.blank}>본문이 비어 있어요.</p>
        : <MarkdownView text={parts.body} />}
    </div>
  );
}
