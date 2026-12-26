import type { JSX } from "react";

import { MarkdownView } from "@/components/ui/markdown";
import type { TestReport } from "@/features/tests/types/test-report";
import { fullTimeText, shortTimeText } from "@/utils/time";
import styles from "./tests.module.css";

export function TestReportCard({ report, titleOf }: { readonly report: TestReport; readonly titleOf: (line: string) => string }): JSX.Element {
  return (
    <article className={styles.reportCard}>
      <header className={styles.reportCardHead}>
        <div className={styles.reportTitle}>
          <MarkdownView text={titleOf(report.headline)} inline />
        </div>
        <span className={styles.reportMeta}>
          <a href={report.htmlUrl} target="_blank" rel="noopener noreferrer" title={`${fullTimeText(report.createdAt)} · GitHub 에서 보기(새 탭)`}>
            <time dateTime={report.createdAt}>{shortTimeText(report.createdAt)}</time>
          </a>
        </span>
      </header>
      {report.rest === "" ? <></> : <div className={styles.reportBody}><MarkdownView text={report.rest} /></div>}
    </article>
  );
}
