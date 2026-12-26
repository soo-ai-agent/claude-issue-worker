import type { JSX } from "react";

import { type LogSummaryCardView, useLogSummaryCard } from "@/features/logs/hooks/use-log-summary-card";
import type { LogFact } from "@/features/logs/types/log-fact";
import type { LogFile } from "@/types/log-file";
import styles from "@/features/logs/components/logs.module.css";
import { LogFactValue } from "./log-fact-value";

/** 이 역할이 무엇을 했고 누구에게 넘겼는지. 목록의 「결과」 칸과 같은 이름이에요. 마지막 줄을 그대로 쓸 때만 데이터 색이에요. .log 를 못 읽었으면 그리지 않아요. */
export function LogSummaryCard({ file }: { file: LogFile }): JSX.Element {
  const card: LogSummaryCardView | null = useLogSummaryCard(file);
  if (card === null) {
    return <></>;
  }
  return (
    <section className={styles.result} aria-label="결과 요약">
      {/* 목록의 「한 일」 칸과 같은 문장이에요. 로그에서 읽은 글이라 데이터 색이에요 */}
      {card.did === "" ? null : <p className={styles.did}><span className={styles.handoffLabel}>한 일</span><span className="data">{card.did}</span></p>}
      <p className={styles.handoff}>
        <span className={styles.handoffLabel}>결과</span>
        <span className={card.summary.fromLog ? "data" : undefined}>{card.summary.handoff === "" ? "남긴 줄이 없어요" : card.summary.handoff}</span>
      </p>
      {card.summary.facts.length === 0
        ? null
        : (
          <dl className={styles.facts}>
            {card.summary.facts.map((found: LogFact): JSX.Element => (
              <div key={found.label}>
                <dt>{found.label}</dt>
                <dd><span className={styles.tone} data-tone={found.tone} aria-hidden="true" /><span><LogFactValue value={found.value} /></span></dd>
              </div>
            ))}
          </dl>
        )}
    </section>
  );
}
