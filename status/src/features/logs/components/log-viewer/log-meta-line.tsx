import { Fragment, type ReactNode } from "react";

import { StatusBadge } from "@/components/ui/status-badge";
import { getIssuePath } from "@/config/paths";
import { IssueLink } from "@/features/logs/components/issue-link";
import { TargetLink } from "@/features/logs/components/target-link";
import { type LogMetaLineView, useLogMetaLine } from "@/features/logs/hooks/use-log-meta-line";
import { makeSizeText, makeSpentTimeText } from "@/features/logs/utils/logs";
import type { LogFile } from "@/types/log-file";
import { getClockText, getFullTimeText } from "@/utils/time";
import styles from "@/features/logs/components/logs.module.css";

interface MetaPart {
  key: string;
  node: ReactNode;
}

function makeMetaParts(meta: LogMetaLineView, file: LogFile): MetaPart[] {
  const parts: MetaPart[] = [];
  if (meta.issue !== null) {
    parts.push({
      key: "issue",
      node: (
        <IssueLink
          number={meta.issue}
          title={meta.issueTitle}
          to={getIssuePath(meta.issue, "overview")}
        />
      ),
    });
  }
  if (meta.target !== null) {
    parts.push({ key: "target", node: <TargetLink target={meta.target} /> });
  }
  if (meta.status !== null) {
    parts.push({
      key: "status",
      node: <StatusBadge tone={meta.status.tone} label={meta.status.label} />,
    });
  }
  if (meta.started !== "") {
    const finishedText =
      meta.finished === ""
        ? ""
        : ` → ${getClockText(meta.finished)} (${makeSpentTimeText(meta.started, meta.finished)})`;
    parts.push({
      key: "time",
      node: (
        <span className="data" title={getFullTimeText(meta.started)}>
          {getClockText(meta.started)}
          {finishedText}
        </span>
      ),
    });
  }
  if (file.attempt > 1) {
    parts.push({
      key: "attempt",
      node: (
        <span>
          <span className="data">{file.attempt}</span>번째 시도
        </span>
      ),
    });
  }
  parts.push({ key: "size", node: <span className="data">{makeSizeText(file.logBytes)}</span> });
  return parts;
}

export function LogMetaLine({ file }: { file: LogFile }) {
  const meta = useLogMetaLine(file);
  return (
    <p className={styles.meta}>
      {makeMetaParts(meta, file).map((part, index) => (
        <Fragment key={part.key}>
          {index === 0 ? null : (
            <span className={styles.dot} aria-hidden="true">
              ·
            </span>
          )}
          {part.node}
        </Fragment>
      ))}
    </p>
  );
}
