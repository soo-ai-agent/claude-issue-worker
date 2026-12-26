import type { JSX } from "react";

import styles from "./ontology-view.module.css";

/** 스킬 그룹 이름을 칩으로 늘어놓습니다. 그룹이 없으면 empty 글을 보여 줍니다. */
export function SkillGroupChips({ groups, empty }: { groups: readonly string[]; empty: string }): JSX.Element {
  if (groups.length === 0) {
    return <span className={styles.muted}>{empty}</span>;
  }
  return (
    <ul className={styles.chips}>
      {groups.map((group: string): JSX.Element => <li key={group} className={styles.chip}><code className="data">{group}</code></li>)}
    </ul>
  );
}
