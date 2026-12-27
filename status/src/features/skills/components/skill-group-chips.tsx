import styles from "./ontology-view.module.css";

export function SkillGroupChips({ groups, empty }: { groups: string[]; empty: string }) {
  if (groups.length === 0) {
    return <span className={styles.muted}>{empty}</span>;
  }
  return (
    <ul className={styles.chips}>
      {groups.map((group) => (
        <li key={group} className={styles.chip}>
          <code className="data">{group}</code>
        </li>
      ))}
    </ul>
  );
}
