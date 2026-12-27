import styles from "@/features/dashboard/components/commit-page.module.css";

export function CommitCounts({ additions, deletions }: { additions: number; deletions: number }) {
  return (
    <span className={styles.counts}>
      <span className={styles.added} aria-label={`${additions}줄 더함`}>
        +{additions}
      </span>
      <span className={styles.deleted} aria-label={`${deletions}줄 뺌`}>
        −{deletions}
      </span>
    </span>
  );
}
