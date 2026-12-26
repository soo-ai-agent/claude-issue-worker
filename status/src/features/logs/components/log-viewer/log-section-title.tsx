import type { JSX } from "react";

import { type SectionTitle, makeSectionTitle } from "@/features/logs/utils/sections";
import type { LogSection } from "@/features/logs/types/log-section";
import styles from "@/features/logs/components/logs.module.css";

export function LogSectionTitle({ section }: { section: LogSection }): JSX.Element {
  const title: SectionTitle = makeSectionTitle(section);
  return (
    <summary>
      {title.stage === null ? null : <span className={styles.stage}>{title.stage} 단계</span>}
      <span className={styles.sectionTitle}>{title.title}</span>
      <span className={styles.sectionCount}>{section.lines.length}줄</span>
      {title.errorCount === 0 ? null : <span className={styles.sectionErrors}>오류 {title.errorCount}</span>}
    </summary>
  );
}
