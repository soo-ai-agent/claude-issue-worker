import type { JSX } from "react";

import type { LogLine } from "@/features/logs/types/log-line";
import type { LogSection } from "@/features/logs/types/log-section";
import styles from "@/features/logs/components/logs.module.css";
import { LogLineRow } from "./log-line-row";
import { LogSectionTitle } from "./log-section-title";

/**
 * 접을 수 있는 구획 하나입니다.
 *
 * @param isOpen - 처음에 펼쳐 둘지. 「모두 접기·펼치기」는 부모가 key 를 바꿔 구획을 새로 그려 한꺼번에 맞춰요.
 */
export function LogSectionBlock({ section, isOpen }: { section: LogSection; isOpen: boolean }): JSX.Element {
  return (
    <details className={styles.section} open={isOpen}>
      <LogSectionTitle section={section} />
      {section.lines.map((line: LogLine): JSX.Element => <LogLineRow key={line.number} line={line} />)}
    </details>
  );
}
