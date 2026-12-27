import { StatusBadge } from "@/components/ui/status-badge";
import { REPOSITORY } from "@/config/dashboard";
import type { CaptureResultHead as Head } from "@/features/tests/types/capture-result-head";
import { VERDICT_TEXT, VERDICT_TONE } from "@/features/tests/utils/tests";
import { getFullTimeText, getShortTimeText } from "@/utils/time";
import styles from "./tests.module.css";

export function CaptureResultHead({ head }: { head: Head }) {
  return (
    <div className={styles.reportHead}>
      <StatusBadge tone={VERDICT_TONE[head.verdict]} label={VERDICT_TEXT[head.verdict]} />
      <span className={styles.muted}>
        마지막 테스트{" "}
        <time
          className="data-muted"
          dateTime={head.uploadedAt}
          title={getFullTimeText(head.uploadedAt)}
        >
          {getShortTimeText(head.uploadedAt)}
        </time>
      </span>
      {head.captureCount > 0 && (
        <span className={styles.muted}>
          캡처 <span className="data-muted">{head.captureCount}장</span> · 누르면 크게 봐요
        </span>
      )}
      {head.runId === null ? null : (
        <a
          href={`https://github.com/${REPOSITORY}/actions/runs/${head.runId}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          GitHub 에서 보기(새 탭)
        </a>
      )}
    </div>
  );
}
