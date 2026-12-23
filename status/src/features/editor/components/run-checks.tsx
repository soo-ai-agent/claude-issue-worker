import type { UseMutationResult } from "@tanstack/react-query";
import type { JSX } from "react";

import { ApiError } from "@/api/common/api-error";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { REPOSITORY } from "@/config/dashboard";
import { EngineWorkflow } from "@/config/engine";
import { useStartTest } from "@/features/tests/hooks/use-start-test";
import styles from "@styles/features/editor/components/run-checks.module.css";

/**
 * PR 의 테스트와 리뷰를 다시 돌리는 버튼입니다. 「E2E 테스트」 화면과 같은 길(claude-test 워크플로 띄우기)을 써요.
 * 테스터가 통과하면 엔진이 리뷰어를 이어서 띄워요(test/test 의 start_reviewer).
 */
export function RunChecks({ pr, label }: { pr: number; label: string }): JSX.Element {
  const start: UseMutationResult<void, Error, number> = useStartTest();
  // 워크플로 파일이 없으면 GitHub 이 404 로 답한다
  const hasNoTester: boolean = start.error instanceof ApiError && start.error.status === 404;
  return (
    <div className={styles.run}>
      {/* 누르기 전에 무슨 일이 이어지는지 알린다. 테스터는 테스트만 돌리지 않고 PR 에 커밋을 더하고 다음 역할을 띄운다(test/test 의 main) */}
      <p className={styles.before}>
        누르면 테스터가 이 PR 에 테스트를 더 써서 올리고 돌려요. 통과하면 리뷰로 넘어가고, 실패하면 Claude 가 코드를 다시 고쳐요.
        자동 병합을 켜 두었다면 리뷰까지 통과한 뒤 병합될 수 있어요.
      </p>
      <button type="button" disabled={start.isPending || start.isSuccess} onClick={(): void => start.mutate(pr)}>
        {start.isPending ? "띄우는 중…" : label}
      </button>
      {start.isSuccess
        ? <p role="status">테스터를 띄웠어요. 테스트를 통과하면 리뷰어가 이어서 봐요. 몇 초 뒤 이 이슈의 「테스트」 탭에 보여요.</p>
        : null}
      {hasNoTester
        ? (
          <p role="alert">
            이 저장소에 테스터(<code>{EngineWorkflow.TEST}</code>)가 없거나 토큰에 Actions 쓰기 권한이 없어 여기서 띄우지 못했어요.
            GitHub 의 Actions 에서 리뷰(<code>{EngineWorkflow.REVIEW}</code>)를 PR 번호 <span className="data">{pr}</span> 로 직접 띄울 수 있어요.{" "}
            <a href={`https://github.com/${REPOSITORY}/actions/workflows/${EngineWorkflow.REVIEW}`} target="_blank" rel="noopener noreferrer">Actions 열기(새 탭)</a>
          </p>
        )
        : start.isError ? <QueryErrorNotice error={start.error} /> : null}
    </div>
  );
}
