import type { UseMutationResult } from "@tanstack/react-query";
import type { JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { REPOSITORY } from "@/config/dashboard";
import { EngineWorkflow } from "@/config/engine";
import { useStartTest } from "@/features/editor/hooks/use-start-test";
import { isNotFound } from "@/lib/error-message";
import styles from "./run-checks.module.css";

/**
 * PR 의 테스트와 리뷰를 다시 돌리는 버튼입니다. 「E2E 테스트」 화면과 같은 길(claude-test 워크플로 띄우기)을 써요.
 * 테스터가 통과하면 엔진이 리뷰어를 이어서 띄워요(test/test 의 start_reviewer).
 */
export function RunChecks({pr, label, isPrimary = false}: { pr: number; label: string; isPrimary?: boolean }): JSX.Element {
  const start: UseMutationResult<void, Error, number> = useStartTest();
  // 워크플로 파일이 없으면 GitHub 이 404 로 답한다
  const hasNoTester: boolean = isNotFound(start.error);
  return (
    <div className={styles.run}>
      <Button data-variant={isPrimary ? "primary" : undefined} disabled={start.isPending || start.isSuccess} onClick={(): void => start.mutate(pr)}>
        {start.isPending ? "띄우는 중…" : label}
      </Button>
      {/* 누르기 전에 무슨 일이 이어지는지 알린다. 테스터는 테스트만 돌리지 않고 PR 에 커밋을 더하고 다음 역할을 띄운다(test/test 의 main) */}
      <p className={styles.before}>
        테스터가 이 PR 에 테스트를 더해 돌리고, 통과하면 리뷰로 넘어가요. 자동 병합을 켜 두었다면 병합까지 될 수 있어요.
      </p>
      {start.isSuccess
        ? <p role="status">테스터를 띄웠어요. 곧 이 이슈의 「테스트」 탭에 보여요.</p>
        : <></>}
      {hasNoTester
        ? (
          <p role="alert">
            이 저장소에 테스터(<code>{EngineWorkflow.TEST}</code>)가 없거나 토큰에 Actions 쓰기 권한이 없어 여기서 띄우지 못했어요.
            GitHub 의 Actions 에서 리뷰(<code>{EngineWorkflow.REVIEW}</code>)를 PR 번호 <span className="data">{pr}</span> 로 직접 띄울 수 있어요.{" "}
            <a href={`https://github.com/${REPOSITORY}/actions/workflows/${EngineWorkflow.REVIEW}`} target="_blank" rel="noopener noreferrer">Actions 열기(새 탭)</a>
          </p>
        )
        : start.isError ? <QueryErrorNotice error={start.error} /> : <></>}
    </div>
  );
}
