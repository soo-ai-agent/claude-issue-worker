import type { JSX } from "react";

import { EmptyState } from "@/components/ui/empty-state";

// 엔진 저장소의 설치 문서. 착수·리뷰어 워크플로에 contents: write 를 주는 법이 있다
const LOGS_DOCS_URL: string = "https://github.com/soo-ai-agent/claude-issue-worker/blob/main/docs/flow.md#실행-로그";

/** 로그가 아직 없을 때. 엔진을 새로 받은 뒤 다음 실행부터 쌓이고, 일부 워크플로는 권한을 바꿔야 해요. */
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
