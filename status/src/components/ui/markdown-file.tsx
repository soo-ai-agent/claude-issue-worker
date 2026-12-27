import { MarkdownView } from "@/components/ui/markdown";
import { NoValue } from "@/components/ui/no-value";
import { splitFrontmatter } from "@/utils/frontmatter";
import styles from "./markdown-file.module.css";

// 마크다운 파일 하나. 맨 앞에 적은 속성(--- 사이의 이름: 값)은 표로, 나머지는 글로 보여 준다
export function MarkdownFile({ text }: { text: string }) {
  const { properties, body } = splitFrontmatter(text);
  return (
    <div className={styles.file}>
      {properties.length > 0 && (
        <dl className={styles.properties} aria-label="머리말">
          {properties.map(([name, value]) => (
            <div key={name} className={styles.property}>
              <dt>{name}</dt>
              <dd>{value === "" ? <NoValue /> : <MarkdownView inline text={value} />}</dd>
            </div>
          ))}
        </dl>
      )}
      {body.trim() === "" ? (
        <p className={styles.blank}>본문이 비어 있어요.</p>
      ) : (
        <MarkdownView text={body} />
      )}
    </div>
  );
}
