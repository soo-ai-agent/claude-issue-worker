import type { LogFact } from "@/features/logs/types/log-fact";
import type { LogSummary } from "@/features/logs/types/log-summary";
import { type UseQueryResult } from "@tanstack/react-query";
import { useMemo, type JSX } from "react";

import styles from "@/features/logs/components/logs.module.css";
import { readLogSummary } from "@/features/logs/utils/summary";
import { getLogFilePath } from "@/lib/github/logs";
import type { LogFile } from "@/types/log-file";
import baseStyles from "@/components/ui/base.module.css";
import { useGetLogText } from "@/hooks/use-get-log-text";

export function LogSummaryCard({ file }: { file: LogFile }): JSX.Element {
  const textQuery: UseQueryResult<string, Error> = useGetLogText(getLogFilePath(file, "log"));
  const text: string | undefined = textQuery.data;
  const summary: LogSummary | null = useMemo((): LogSummary | null => (text === undefined ? null : readLogSummary(text, file.role)), [text, file.role]);
  if (summary === null) {
    return <></>;
  }
  return (
    <section className={styles.result} aria-label="결과 요약">
      {summary.doneText !== "" ? (
        <p className={styles.did}>
          <span className={styles.handoffLabel}>한 일</span>
          <span className={baseStyles.data}>{summary.doneText}</span>
        </p>
      ) : (
        <></>
      )}
      <p className={styles.handoff}>
        <span className={styles.handoffLabel}>결과</span>
        <span className={summary.isLastLogLine ? baseStyles.data : undefined}>{summary.handoff === "" ? "남긴 줄이 없어요" : summary.handoff}</span>
      </p>
      {summary.facts.length > 0 ? (
        <dl className={styles.facts}>
          {summary.facts.map(
            (fact: LogFact): JSX.Element => (
              <div key={fact.label}>
                <dt>{fact.label}</dt>
                <dd>
                  <span className={styles.tone} data-tone={fact.tone} aria-hidden="true" />
                  <span>
                    <FactValue value={fact.value} />
                  </span>
                </dd>
              </div>
            ),
          )}
        </dl>
      ) : (
        <></>
      )}
    </section>
  );
}

// 예: 「claude-passed 를 붙여요 — 걸린 항목이 있어요」
function FactValue({ value }: { value: string }): string | JSX.Element {
  const [main, ...reasons] = value.split(" — ");
  if (reasons.length === 0) {
    return value;
  }
  return (
    <>
      {main} <span className={baseStyles.dataMuted}>{reasons.join(" — ")}</span>
    </>
  );
}
