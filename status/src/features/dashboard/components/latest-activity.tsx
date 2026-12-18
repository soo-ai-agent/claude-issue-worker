import type { JSX } from "react";

import { activityTail } from "@/features/dashboard/utils/work-rounds";
import type { Comment } from "@/types/github";
import { clockText, dayText } from "@/utils/time";
import styles from "@styles/features/dashboard/components/latest-activity.module.css";

/** 마지막 활동 코멘트의 끝 몇 줄을 보여 줍니다. 역할이 도는 동안 10초마다 바뀌는 코멘트예요. */
export function LatestActivity({ comment }: { comment: Comment | undefined }): JSX.Element | null {
  if (comment === undefined) {
    return null;
  }
  return (
    <section className={styles.activity} aria-label="최근 활동">
      <h3 className={styles.title}>
        최근 활동{" "}
        <a className={styles.when} href={comment.html_url}>
          {dayText(comment.updated_at)} {clockText(comment.updated_at)}
        </a>
      </h3>
      <pre className={styles.log}>{activityTail(comment).join("\n")}</pre>
    </section>
  );
}
