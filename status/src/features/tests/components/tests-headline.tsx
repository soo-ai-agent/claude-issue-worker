import type { JSX } from "react";
import { Link } from "react-router-dom";

import { StatusBadge } from "@/components/ui/status-badge";
import { TESTS_PATH } from "@/config/paths";
import type { TestRow } from "@/features/tests/types/test-row";
import { TestVerdict } from "@/features/tests/types/test-verdict";
import { VERDICT_HINT, VERDICT_TEXT, VERDICT_TONE, runNameOf } from "@/features/tests/utils/tests";
import { fullTimeText, shortTimeText } from "@/utils/time";
import styles from "./tests.module.css";

/** 화면 맨 위의 한 줄 판정. 도는 테스트가 있으면 그것을, 없으면 마지막으로 끝난 테스트를 알려 줘요 */
export function TestsHeadline({ running, last }: { readonly running: TestRow | null; readonly last: TestRow | null }): JSX.Element {
  if (running !== null) {
    return <p className={styles.headline}>지금 <span className="data">{runNameOf(running)}</span> 을 테스트하는 중이에요.</p>;
  }
  if (last === null) {
    return <p className={styles.headline}>아직 끝난 테스트가 없어요. 아래에서 첫 테스트를 돌려 보세요.</p>;
  }
  return (
    <p className={styles.headline}>
      마지막 테스트 <span className="data">{runNameOf(last)}</span>
      <StatusBadge tone={VERDICT_TONE[last.verdict]} label={VERDICT_TEXT[last.verdict]} />
      <time className="data-muted" dateTime={last.run.run_started_at} title={fullTimeText(last.run.run_started_at)}>{shortTimeText(last.run.run_started_at)}</time>
      <span>— {VERDICT_HINT[last.verdict]}.</span>
      {last.pr !== null && last.verdict !== TestVerdict.NONE
        ? <Link to={`${TESTS_PATH}/reports?pr=${last.pr}`}>보고 보기</Link>
        : <a href={last.run.html_url} target="_blank" rel="noopener noreferrer">GitHub 에서 보기(새 탭)</a>}
    </p>
  );
}
