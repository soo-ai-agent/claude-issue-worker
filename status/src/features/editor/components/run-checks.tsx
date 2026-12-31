import type { JSX } from "react";
import { useMutation, useQueryClient, type QueryClient, type UseMutationResult } from "@tanstack/react-query";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { REPOSITORY } from "@/config/dashboard";
import { EngineWorkflow } from "@/config/engine";
import { EngineMissingNotice } from "@/features/settings/components/engine-missing-notice";
import { isNotFound } from "@/lib/error-message";
import { startTest, testRunsOptions } from "@/lib/github/tests";
import styles from "./run-checks.module.css";
import baseStyles from "@/components/ui/base.module.css";

export function RunChecks({ pr, label }: { pr: number; label: string }): JSX.Element {
  const queryClient: QueryClient = useQueryClient();
  const start: UseMutationResult<void, Error, number> = useMutation({
    mutationFn: startTest,
    onSettled: (): Promise<void> => queryClient.invalidateQueries({ queryKey: testRunsOptions().queryKey }),
  });
  const hasNoTester: boolean = isNotFound(start.error);
  return (
    <div className={styles.run}>
      <p className={styles.before}>테스터가 이 PR 에 테스트를 더해 돌리고, 통과하면 리뷰로 넘어가요. 자동 병합을 켜 두었다면 병합까지 될 수 있어요.</p>
      <Button disabled={start.isPending || start.isSuccess} onClick={(): void => start.mutate(pr)}>
        {start.isPending ? "띄우는 중…" : label}
      </Button>
      {start.isSuccess ? <p role="status">테스터를 띄웠어요. 곧 이 이슈의 「테스트」 탭에 보여요.</p> : <></>}
      {hasNoTester ? (
        <EngineMissingNotice>
          토큰에 Actions 쓰기 권한이 없을 때도 이렇게 돼요. GitHub 의 Actions 에서 리뷰(
          <code>{EngineWorkflow.REVIEW}</code>)를 PR 번호 <span className={baseStyles.data}>{pr}</span> 로 직접 띄울 수 있어요.{" "}
          <a href={`https://github.com/${REPOSITORY}/actions/workflows/${EngineWorkflow.REVIEW}`} target="_blank" rel="noopener noreferrer">
            Actions 열기(새 탭)
          </a>
        </EngineMissingNotice>
      ) : (
        <></>
      )}
      {start.isError && !hasNoTester ? <QueryErrorNotice error={start.error} /> : <></>}
    </div>
  );
}
