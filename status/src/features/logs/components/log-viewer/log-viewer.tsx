import type { JSX } from "react";
import { Link } from "react-router-dom";

import { SubMenu, type SubMenuItem } from "@/components/layouts/sub-menu";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon, IconName } from "@/components/ui/icon";
import { LOGS_PATH } from "@/config/paths";
import { useLogViewer } from "@/features/logs/hooks/use-log-viewer";
import type { ClaudeLogBody } from "@/features/logs/types/claude-log-body";
import { LogViewKind } from "@/features/logs/types/log-view-kind";
import { getRoleName } from "@/features/logs/utils/role-name";
import styles from "@/features/logs/components/logs.module.css";
import { ClaudeLog } from "./claude-log";
import { LogMetaLine } from "./log-meta-line";
import { LogSummaryCard } from "./log-summary-card";
import { RunLog } from "./run-log";

interface LogViewerProps {
  role: string;
  runKey: string;
  renderClaudeBody: (body: ClaudeLogBody) => JSX.Element;
}

export function LogViewer({ role, runKey, renderClaudeBody }: LogViewerProps) {
  const viewer = useLogViewer(role, runKey);
  if (viewer.status === "pending") {
    return <QueryLoading />;
  }
  if (viewer.status === "error") {
    return <QueryErrorNotice error={viewer.error} />;
  }
  if (viewer.file === null) {
    return (
      <section>
        <div className={styles.titleRow}>
          <Link className={styles.back} to={LOGS_PATH} aria-label="로그 목록으로">
            <Icon name={IconName.ARROW_LEFT} />
          </Link>
          <h2>로그</h2>
        </div>
        <EmptyState
          title="이 실행의 로그가 없어요."
          action={
            <Link className="button" data-variant="primary" to={LOGS_PATH}>
              로그 목록으로
            </Link>
          }
        />
      </section>
    );
  }
  const isClaude = viewer.view === LogViewKind.Claude;
  const items: SubMenuItem[] = [
    { to: "?", label: "실행 로그", isActive: () => !isClaude },
    ...(viewer.file.hasJsonl
      ? [
          {
            to: `?view=${LogViewKind.Claude}`,
            label: "Claude 대화",
            isActive: (): boolean => isClaude,
          },
        ]
      : []),
  ];
  return (
    <section>
      <div className={styles.titleRow}>
        <Link
          className={styles.back}
          to={`${LOGS_PATH}?role=${viewer.file.role}`}
          aria-label="로그 목록으로"
        >
          <Icon name={IconName.ARROW_LEFT} />
        </Link>
        <h2>{getRoleName(viewer.file.role)} 로그</h2>
        <span className="data-muted">실행 {viewer.file.runId}</span>
      </div>
      <LogMetaLine file={viewer.file} />
      <LogSummaryCard file={viewer.file} />
      <SubMenu items={items} label="로그 종류" level={2} />
      {isClaude ? (
        <ClaudeLog file={viewer.file} renderBody={renderClaudeBody} />
      ) : (
        <RunLog file={viewer.file} />
      )}
    </section>
  );
}
