import type { JSX } from "react";

import { StatusBadge } from "@/components/ui/status-badge";
import { REPOSITORY } from "@/config/dashboard";
import type { CaptureResultHead as Head } from "@/features/tests/types/capture-result-head";
import { VERDICT_TEXT, VERDICT_TONE } from "@/features/tests/utils/tests";
import { fullTimeText, shortTimeText } from "@/utils/time";
import styles from "./tests.module.css";

/** 캡처 탭 머리의 한 줄입니다. 고른 PR 의 마지막 판정, 때, 캡처 수를 알려요. */
export function CaptureResultHead({ head }: { readonly head: Head }): JSX.Element {
  return (
    <div className={styles.reportHead}>
      <StatusBadge tone={VERDICT_TONE[head.verdict]} label={VERDICT_TEXT[head.verdict]} />
      <span className={styles.muted}>
        마지막 테스트 <time className="data-muted" dateTime={head.at} title={fullTimeText(head.at)}>{shortTimeText(head.at)}</time>
      </span>
      {head.captureCount > 0 ? <span className={styles.muted}>캡처 <span className="data-muted">{head.captureCount}장</span> · 누르면 크게 봐요</span> : <></>}
      {head.run === null
        ? <></>
        : <a href={`https://github.com/${REPOSITORY}/actions/runs/${head.run}`} target="_blank" rel="noopener noreferrer">GitHub 에서 보기(새 탭)</a>}
    </div>
  );
}
