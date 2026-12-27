import styles from "./test-catalog.module.css";

export function CatalogDoes({ steps, pr }: { readonly steps: readonly string[]; readonly pr: number | null }) {
  return (
    <div className={styles.does}>
      <span className={styles.label}>하는 일</span>
      <ol>{steps.map((step, index) => <li key={index}>{step}</li>)}</ol>
      {pr === null ? <></> : <span className={styles.source}>PR <span className="data-muted">#{pr}</span> 보고에서</span>}
    </div>
  );
}
