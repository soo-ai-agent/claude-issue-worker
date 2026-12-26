import { type JSX, useState } from "react";

import { Button } from "@/components/ui/button";
import type { LogEntry } from "@/features/workspace/utils/full-log";
import { type OutputLine, type OutputView, outputViewOf } from "@/features/workspace/utils/log-output";
import styles from "./full-log-view.module.css";

/** ⎿ 아래 줄들입니다. 긴 결과는 앞 몇 줄만 보이고 「더 보기」로 펼쳐요. */
export function LogOutput({entry, compact}: { entry: LogEntry; compact: boolean }): JSX.Element {
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const output: OutputView = outputViewOf(entry, compact, isExpanded);
  return (
    <div className={styles.output} data-error={entry.isError ? "true" : undefined}>
      <span className={styles.elbow} aria-hidden="true">⎿</span>
      <div className={styles.lines}>
        {output.lines.map((line: OutputLine): JSX.Element => (
          <div key={line.id} className={styles.line} data-diff={line.diff ?? undefined}>{line.text}</div>
        ))}
        {output.hiddenCount === 0
          ? <></>
          : (
            <Button className={styles.more} onClick={(): void => setIsExpanded(true)}>
              … {output.hiddenCount}줄 더 보기
            </Button>
          )}
      </div>
    </div>
  );
}
