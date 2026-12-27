import { type JSX, memo } from "react";

import type { LogLine } from "@/features/logs/types/log-line";
import { URL_LINE_PATTERN, getLineKind } from "@/features/logs/utils/sections";
import styles from "@/features/logs/components/logs.module.css";

interface LogLineRowProps {
  line: LogLine;
}

export const LogLineRow = memo(function LogLineRow({ line }: LogLineRowProps): JSX.Element {
  return (
    <div className={styles.line} data-kind={getLineKind(line)}>
      <span className={styles.number} aria-hidden="true">
        {line.number}
      </span>
      <span className={styles.mark} aria-hidden="true">
        {line.isError ? "!" : ""}
      </span>
      <span className={styles.text} title={line.text}>
        {line.isError ? <span className="sr-only">오류: </span> : null}
        {URL_LINE_PATTERN.test(line.text) ? (
          <a href={line.text} target="_blank" rel="noopener noreferrer">
            {line.text}
          </a>
        ) : (
          line.text
        )}
      </span>
    </div>
  );
});
