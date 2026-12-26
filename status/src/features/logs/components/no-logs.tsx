import type { JSX } from "react";

import { EmptyState } from "@/components/ui/empty-state";

const LOGS_DOCS_URL: string = "https://github.com/soo-ai-agent/claude-issue-worker/blob/main/docs/flow.md#실행-로그";

export function NoLogs({ compact }: { compact?: boolean }): JSX.Element {
  return (
    <EmptyState
      compact={compact}
      title="아직 로그가 없어요."
      description={(
        <>
          실행이 끝나면 여기에 쌓여요. 계속 비어 있으면
          {" "}<a href={LOGS_DOCS_URL} target="_blank" rel="noopener noreferrer">로그 설정 문서 보기(새 탭)</a>
        </>
      )}
    />
  );
}
