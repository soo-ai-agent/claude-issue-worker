import { MarkdownView } from "@/components/ui/markdown";
import type { TestReport } from "@/features/tests/types/test-report";
import { getFullTimeText, getShortTimeText } from "@/utils/time";
import styles from "./tests.module.css";

export function TestReportCard({
  report,
  makeTitle,
}: {
  report: TestReport;
  makeTitle: (line: string) => string;
}) {
  return (
    <article className={styles.reportCard}>
      <header className={styles.reportCardHead}>
        <div className={styles.reportTitle}>
          <MarkdownView text={makeTitle(report.headline)} inline />
        </div>
        <span className={styles.reportMeta}>
          <a
            href={report.htmlUrl}
            target="_blank"
            rel="noopener noreferrer"
            title={`${getFullTimeText(report.createdAt)} · GitHub 에서 보기(새 탭)`}
          >
            <time dateTime={report.createdAt}>{getShortTimeText(report.createdAt)}</time>
          </a>
        </span>
      </header>
      {report.body === "" ? null : (
        <div className={styles.reportBody}>
          <MarkdownView text={report.body} />
        </div>
      )}
    </article>
  );
}
