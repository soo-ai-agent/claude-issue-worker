import type { JSX } from "react";
import { Link } from "react-router-dom";

import { EmptyState } from "@/components/ui/empty-state";
import { NoValue } from "@/components/ui/no-value";
import { REPOSITORY, issuePath, workspacePath } from "@/config/dashboard";
import { ROLES, type Role } from "@/config/engine";
import type { LogRowTarget } from "@/features/logs/types/logs";
import { targetLabelOf } from "@/features/logs/utils/rows";
import styles from "@styles/features/logs/components/log-parts.module.css";

// 엔진 저장소의 설치 문서. 착수·리뷰어 워크플로에 contents: write 를 주는 법이 있다
export const LOGS_DOCS_URL: string = "https://github.com/soo-ai-agent/claude-issue-worker/blob/main/docs/flow.md#실행-로그";

export function roleName(role: string): string {
  return ROLES.find((found: Role) => found.key === role)?.name ?? role;
}

/** 대상 화면 주소예요. 이슈와 대화는 대시보드 안, PR 은 GitHub 이에요. */
export function targetHrefOf(target: LogRowTarget): { inApp: boolean; to: string } {
  if (target.kind === "workspace") {
    const thread: string = target.thread === null ? "" : `?thread=${encodeURIComponent(target.thread)}`;
    return { inApp: true, to: `${workspacePath(target.name, "chat")}${thread}` };
  }
  return target.kind === "issue"
    ? { inApp: true, to: issuePath(target.number, "overview") }
    : { inApp: false, to: `https://github.com/${REPOSITORY}/pull/${target.number}` };
}

/** 대상 이름을 그 화면으로 가는 링크로 그려요. */
export function TargetLink({ target }: { target: LogRowTarget | null }): JSX.Element {
  if (target === null) {
    return <NoValue />;
  }
  const href = targetHrefOf(target);
  return href.inApp ? <Link to={href.to}>{targetLabelOf(target)}</Link> : <a href={href.to}>{targetLabelOf(target)}</a>;
}

/**
 * 「이슈 #17 제목」 링크예요.
 *
 * @param title - 보드에서 읽은 이슈 제목. 모르면 null 이고 번호만 그려요.
 * @param label - 링크 이름을 따로 줄 때(목록의 「… 로그만 보기」).
 * @param oneLine - 참이면 긴 제목을 한 줄로 자르고 title 로 다 보여 줘요(목록). 아니면 줄을 바꿔 다 보여 줘요.
 */
export function IssueLink({ number, title, to, label, oneLine }: {
  number: number;
  title: string | null;
  to: string;
  label?: string;
  oneLine?: boolean;
}): JSX.Element {
  return (
    <Link className={styles.issue} to={to} aria-label={label} title={oneLine ? title ?? undefined : undefined}>
      <span className={styles.issueNumber}>이슈 <span className="data">#{number}</span></span>
      {title === null ? null : <span className={`data ${oneLine ? styles.oneLine : ""}`}>{title}</span>}
    </Link>
  );
}

/** 로그가 아직 없을 때. 엔진을 새로 받은 뒤 다음 실행부터 쌓이고, 일부 워크플로는 권한을 바꿔야 해요. */
export function NoLogs({ compact }: { compact?: boolean }): JSX.Element {
  return (
    <EmptyState
      compact={compact}
      title="아직 로그가 없어요."
      description={(
        <>
          엔진을 새 버전으로 바꾼 뒤 다음 실행부터 역할마다 로그가 <code>claude-logs</code> 브랜치에 쌓여요.
          착수(<code>claude-dispatch.yml</code>)와 리뷰어(<code>claude-review.yml</code>) 워크플로는
          {" "}<code>permissions</code> 의 <code>contents</code> 를 <code>write</code> 로 바꿔야 로그를 올릴 수 있어요.
          {" "}<a href={LOGS_DOCS_URL} target="_blank" rel="noopener noreferrer">실행 로그 문서 보기(새 탭)</a>
        </>
      )}
    />
  );
}
