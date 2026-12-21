import type { JSX } from "react";
import { Link } from "react-router-dom";

import { EmptyState } from "@/components/ui/empty-state";
import { NoValue } from "@/components/ui/no-value";
import { REPOSITORY, issuePath } from "@/config/dashboard";
import { ROLES, type Role } from "@/config/engine";
import type { LogTarget } from "@/features/logs/types/logs";

// 엔진 저장소의 설치 문서. 착수·리뷰어 워크플로에 contents: write 를 주는 법이 있다
export const LOGS_DOCS_URL: string = "https://github.com/soo-ai-agent/claude-issue-worker/blob/main/docs/flow.md#실행-로그";

export function roleName(role: string): string {
  return ROLES.find((found: Role) => found.key === role)?.name ?? role;
}

/** 이슈는 대시보드 이슈 화면으로, PR 은 GitHub 으로 갑니다. */
export function TargetLink({ target }: { target: LogTarget | null }): JSX.Element {
  if (target === null) {
    return <NoValue />;
  }
  return target.kind === "issue"
    ? <Link to={issuePath(target.number, "overview")}>이슈 #{target.number}</Link>
    : <a href={`https://github.com/${REPOSITORY}/pull/${target.number}`}>PR #{target.number}</a>;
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
