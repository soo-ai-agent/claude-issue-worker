// 로그에서 뽑은 「한 일」, 「결과」와 결과 표
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import styles from "@/features/logs/components/logs.module.css";
import { readLogSummary } from "@/features/logs/utils/summary";
import { getLogFilePath, logTextOptions } from "@/lib/github/logs";
import type { LogFile } from "@/types/shared";

export function LogSummaryCard({ file }: { file: LogFile }) {
  const textQuery = useQuery(logTextOptions(getLogFilePath(file, "log")));
  const text = textQuery.data;
  // 로그가 커서 글이 바뀔 때만 다시 읽는다
  const summary = useMemo(
    () => (text === undefined ? null : readLogSummary(text, file.role)),
    [text, file.role],
  );
  if (summary === null) {
    return null;
  }
  return (
    <section className={styles.result} aria-label="결과 요약">
      {summary.doneText !== "" && (
        <p className={styles.did}>
          <span className={styles.handoffLabel}>한 일</span>
          <span className="data">{summary.doneText}</span>
        </p>
      )}
      <p className={styles.handoff}>
        <span className={styles.handoffLabel}>결과</span>
        <span className={summary.fromLog ? "data" : undefined}>
          {summary.handoff === "" ? "남긴 줄이 없어요" : summary.handoff}
        </span>
      </p>
      {summary.facts.length > 0 && (
        <dl className={styles.facts}>
          {summary.facts.map((fact) => (
            <div key={fact.label}>
              <dt>{fact.label}</dt>
              <dd>
                <span className={styles.tone} data-tone={fact.tone} aria-hidden="true" />
                <span>
                  <FactValue value={fact.value} />
                </span>
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}

// 「claude-passed 를 붙여요 — 걸린 항목이 있어요」처럼 줄표 뒤에 까닭이 있으면 까닭을 흐리게 쓴다
function FactValue({ value }: { value: string }) {
  const [main, ...reasons] = value.split(" — ");
  if (reasons.length === 0) {
    return value;
  }
  return (
    <>
      {main} <span className="data-muted">{reasons.join(" — ")}</span>
    </>
  );
}
