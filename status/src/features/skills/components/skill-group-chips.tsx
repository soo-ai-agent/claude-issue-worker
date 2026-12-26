import type { JSX } from "react";

import styles from "./ontology-view.module.css";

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
