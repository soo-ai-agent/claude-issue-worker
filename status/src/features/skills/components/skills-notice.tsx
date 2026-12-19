import type { JSX, ReactNode } from "react";

import styles from "@styles/features/skills/components/skills-notice.module.css";

/** 스킬 화면에서 할 수 없는 일을 알릴 때 쓰는 안내 칸입니다. 무엇이 안 되는지와 다음에 할 일을 함께 적습니다. */
export function SkillsNotice({ title, children }: { title: string; children: ReactNode }): JSX.Element {
  return (
    <div className={styles.notice} role="status">
      <strong>{title}</strong>
      <p>{children}</p>
    </div>
  );
}
