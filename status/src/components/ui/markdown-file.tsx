import type { JSX } from "react";
import { MarkdownView } from "@/components/ui/markdown";
import { NoValue } from "@/components/ui/no-value";
import { splitFrontmatter, type MarkdownParts } from "@/utils/frontmatter";
import styles from "./markdown-file.module.css";

export function MarkdownFile({ text }: { text: string }): JSX.Element {
  const { properties, body }: MarkdownParts = splitFrontmatter(text);
  return (
    <div className={styles.file}>
      {properties.length > 0 ? (
        <dl className={styles.properties} aria-label="머리말">
          {properties.map(
            ([name, value]: [string, string]): JSX.Element => (
              <div key={name} className={styles.property}>
                <dt>{name}</dt>
                <dd>{value === "" ? <NoValue /> : <MarkdownView inline text={value} />}</dd>
              </div>
            ),
          )}
        </dl>
      ) : (
        <></>
      )}
      {body.trim() === "" ? <p className={styles.blank}>본문이 비어 있어요.</p> : <MarkdownView text={body} />}
    </div>
  );
}
