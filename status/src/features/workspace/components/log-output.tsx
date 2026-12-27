import { useState } from "react";

import { Button } from "@/components/ui/button";
import type { LogEntry } from "@/features/workspace/utils/full-log";
import { makeOutputView } from "@/features/workspace/utils/log-output";
import styles from "./full-log-view.module.css";

export function LogOutput({ entry, compact }: { entry: LogEntry; compact: boolean }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const output = makeOutputView(entry, compact, isExpanded);
  return (
    <div className={styles.output} data-error={entry.isError ? "true" : undefined}>
      <span className={styles.elbow} aria-hidden="true">
        ⎿
      </span>
      <div className={styles.lines}>
        {output.lines.map((line) => (
          <div key={line.id} className={styles.line} data-diff={line.diffKind ?? undefined}>
            {line.text}
          </div>
        ))}
        {output.hiddenCount === 0 ? null : (
          <Button className={styles.more} onClick={() => setIsExpanded(true)}>
            … {output.hiddenCount}줄 더 보기
          </Button>
        )}
      </div>
    </div>
  );
}
