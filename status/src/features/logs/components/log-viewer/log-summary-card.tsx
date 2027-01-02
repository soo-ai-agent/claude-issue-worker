import type { LogFact, LogSummary } from "@/features/logs/types";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { useCallback, type JSX } from "react";

import styles from "@/features/logs/components/logs.module.css";
import { readLogSummary } from "@/features/logs/utils/summary";
import { getLogFilePath, logTextOptions } from "@/lib/github/logs";
import type { LogFile } from "@/types/shared";

export function LogSummaryCard({ file }: { file: LogFile }): JSX.Element {
  const readSummary: (text: string) => LogSummary = useCallback((text: string): LogSummary => readLogSummary(text, file.role), [file.role]);
  const summaryQuery: UseQueryResult<LogSummary, Error> = useQuery({ ...logTextOptions(getLogFilePath(file, "log")), select: readSummary });
  if (summaryQuery.isPending || summaryQuery.isLoadingError) {
    return <></>;
  }
  const { doneText, handoff, isLastLogLine, facts }: LogSummary = summaryQuery.data;
  return (
    <section className={styles.result} aria-label="결과 요약">
      {doneText !== "" ? (
        <p className={styles.did}>
          <span className={styles.handoffLabel}>한 일</span>
          <span className="data">{doneText}</span>
        </p>
      ) : (
        <></>
      )}
      <p className={styles.handoff}>
        <span className={styles.handoffLabel}>결과</span>
        <span className={isLastLogLine ? "data" : undefined}>{handoff === "" ? "남긴 줄이 없어요" : handoff}</span>
      </p>
      {facts.length > 0 ? (
        <dl className={styles.facts}>
          {facts.map(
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
  const [main, ...reasons]: string[] = value.split(" — ");
  if (reasons.length === 0) {
    return value;
  }
  return (
    <>
      {main} <span className="data-muted">{reasons.join(" — ")}</span>
    </>
  );
}
