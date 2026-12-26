import type { JSX } from "react";

import { type SectionTitle, sectionTitleOf } from "@/features/logs/utils/sections";
import type { LogSection } from "@/features/logs/types/log-section";
import styles from "@/features/logs/components/logs.module.css";

/** 구획 머리입니다. 엔진의 단계 줄("1/4 준비 — …")이면 단계 번호를 따로 보여 줘요. */
export function LogSectionTitle({ section }: { section: LogSection }): JSX.Element {
  const title: SectionTitle = sectionTitleOf(section);
  return (
    <summary>
      {title.stage === null ? null : <span className={styles.stage}>{title.stage} 단계</span>}
      <span className={styles.sectionTitle}>{title.title}</span>
      <span className={styles.sectionCount}>{section.lines.length}줄</span>
      {title.errorCount === 0 ? null : <span className={styles.sectionErrors}>오류 {title.errorCount}</span>}
    </summary>
  );
}
