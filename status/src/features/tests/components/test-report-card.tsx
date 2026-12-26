import type { JSX } from "react";

import { MarkdownView } from "@/components/ui/markdown";
import type { TestReport } from "@/features/tests/types/test-report";
import { fullTimeText, shortTimeText } from "@/utils/time";
import styles from "./tests.module.css";

/**
 * 테스터 보고 하나의 카드입니다.
 * 이슈 테스트 탭의 코멘트 카드와 같은 틀: 판정이 든 제목 줄이 먼저 읽히고, 시각은 오른쪽에 조용히 둔다.
 * PR 은 위 고르기 칸에 이미 있어 카드마다 되풀이하지 않는다.
 *
 * @param titleOf - 보고 첫 줄을 카드 제목으로 읽기 쉽게 고치는 함수.
 */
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
