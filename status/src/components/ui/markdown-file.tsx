import type { JSX } from "react";

import { MarkdownView } from "@/components/ui/markdown";
import { NoValue } from "@/components/ui/no-value";
import { type MarkdownParts, splitFrontmatter } from "@/utils/frontmatter";
import styles from "./markdown-file.module.css";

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
