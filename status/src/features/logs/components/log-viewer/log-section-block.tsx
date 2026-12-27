import styles from "@/features/logs/components/logs.module.css";
import { LogLineRow } from "./log-line-row";
import { LogSectionTitle } from "./log-section-title";
import type { LogSection } from "@/features/logs/types";

export function LogSectionBlock({ section, isOpen }: { section: LogSection; isOpen: boolean }) {
  return (
    <details className={styles.section} open={isOpen}>
      <LogSectionTitle section={section} />
      {section.lines.map((line) => (
        <LogLineRow key={line.number} line={line} />
      ))}
    </details>
  );
}
