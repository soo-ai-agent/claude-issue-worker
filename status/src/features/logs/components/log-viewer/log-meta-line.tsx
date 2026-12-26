import { Fragment, type JSX, type ReactNode } from "react";

import { StatusBadge } from "@/components/ui/status-badge";
import { issuePath } from "@/config/paths";
import { IssueLink } from "@/features/logs/components/issue-link";
import { TargetLink } from "@/features/logs/components/target-link";
import { type LogMetaLineView, useLogMetaLine } from "@/features/logs/hooks/use-log-meta-line";
import { sizeText, spanText } from "@/features/logs/utils/logs";
import type { LogFile } from "@/types/log-file";
import { clockText, fullTimeText } from "@/utils/time";
import styles from "@/features/logs/components/logs.module.css";

/** 한 줄의 칸 하나입니다. 칸 사이에 가운뎃점을 그리려고 목록으로 모아요. */
interface MetaPart {
  readonly key: string;
  readonly node: ReactNode;
}

/**
 * 제목 아래 한 줄: 기반 이슈 · 대상 · 결과 · 시각(걸린 시간) · n번째 시도 · 크기. 역할은 제목에 있어 빼고, 없는 값은 건너뛰어요.
 * 탭을 바꿔도 자리가 그대로예요. .log 를 못 읽으면 크기만 보여요.
 */
export function LogMetaLine({ file }: { file: LogFile }): JSX.Element {
  const meta: LogMetaLineView = useLogMetaLine(file);
  const parts: MetaPart[] = [
    // 이슈는 대시보드로, PR 은 GitHub 으로 가요
    ...(meta.issue === null ? [] : [{ key: "issue", node: <IssueLink number={meta.issue} title={meta.issueTitle} to={issuePath(meta.issue, "overview")} /> }]),
    ...(meta.target === null ? [] : [{ key: "target", node: <TargetLink target={meta.target} /> }]),
    ...(meta.status === null ? [] : [{ key: "status", node: <StatusBadge tone={meta.status.tone} label={meta.status.label} /> }]),
    ...(meta.started === ""
      ? []
      : [{
        key: "time",
        node: (
          <span className="data" title={fullTimeText(meta.started)}>
            {clockText(meta.started)}
            {meta.finished === "" ? null : ` → ${clockText(meta.finished)} (${spanText(meta.started, meta.finished)})`}
          </span>
        ),
      }]),
    ...(file.attempt > 1 ? [{ key: "attempt", node: <span><span className="data">{file.attempt}</span>번째 시도</span> }] : []),
    { key: "size", node: <span className="data">{sizeText(file.size)}</span> },
  ];
  return (
    <p className={styles.meta}>
      {parts.map((part: MetaPart, index: number): JSX.Element => (
        <Fragment key={part.key}>
          {index === 0 ? null : <span className={styles.dot} aria-hidden="true">·</span>}
          {part.node}
        </Fragment>
      ))}
    </p>
  );
}
