import type { JSX } from "react";

import type { LogLine } from "@/features/logs/types/log-line";
import type { LogSection } from "@/features/logs/types/log-section";
import styles from "@/features/logs/components/logs.module.css";
import { LogLineRow } from "./log-line-row";
import { LogSectionTitle } from "./log-section-title";

export function LogSectionBlock({ section, isOpen }: { section: LogSection; isOpen: boolean }): JSX.Element {
  return (
    <details className={styles.section} open={isOpen}>
      <LogSectionTitle section={section} />
      {section.lines.map((line: LogLine): JSX.Element => <LogLineRow key={line.number} line={line} />)}
    </details>
  );
}
