import { useMutation, type UseMutationResult, type UseQueryResult } from "@tanstack/react-query";
import { useState, type JSX } from "react";
import { Link } from "react-router";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { REPOSITORY } from "@/config/dashboard";
import { SETTINGS_SYSTEM_PATH, TOKEN_PATH } from "@/config/paths";
import { runEval } from "@/features/eval/api/eval";
import { type SettingsFile } from "@/lib/github/settings";
import styles from "./eval-board.module.css";
import { useGetSettingsFile } from "@/hooks/use-get-settings-file";

const DEFAULT_WORKFLOW: string = "claude-eval.yml";

export function RunEvalButton(): JSX.Element {
  const settingsQuery: UseQueryResult<SettingsFile, Error> = useGetSettingsFile();
  const run: UseMutationResult<void, Error, string> = useMutation({ mutationFn: runEval });
  const [isOpen, setIsOpen] = useState<boolean>(false);

  // 설정을 비워 두면 빈 글이 오므로 || 로 기본값을 쓴다
  const workflow: string = settingsQuery.data?.values.CLAUDE_EVAL_WORKFLOW || DEFAULT_WORKFLOW;

  function close(): void {
    setIsOpen(false);
  }

  return (
    <>
      {run.isSuccess ? (
        <span className={styles.note}>
          Eval 을 띄웠어요. 몇 분 뒤 결과가 쌓이면 새로 고쳐 주세요. <a href={`https://github.com/${REPOSITORY}/actions/workflows/${workflow}`}>GitHub 에서 보기</a>
        </span>
      ) : (
        <></>
      )}
      <Button onClick={(): void => setIsOpen(true)}>Eval 돌리기</Button>
      {isOpen ? (
        <ConfirmDialog
          title="기본 브랜치에서 Eval 을 돌릴까요?"
          confirmLabel="Eval 돌리기"
          isPending={run.isPending}
          onConfirm={(): void => run.mutate(workflow, { onSuccess: close })}
          onClose={close}
        >
          <p>
            기본 브랜치에서 평가 사례(<code>.claude/evals/&lt;스킬&gt;</code>, 없으면 공유 스킬 저장소의 <code>evals/&lt;스킬&gt;</code>)가 있는 스킬만 설정 › 이슈 자동화의 「스킬 채점(Eval)」 값으로
            채점하고 결과를 기록 브랜치에 쌓아요. 사례가 하나도 없으면 실행은 아무것도 채점하지 않고 끝나요. 사례 수 × 반복 횟수만큼 Claude 를 불러 비용이 들어요. 코드 리뷰 사례 5개를 1번씩 돌리면 약
            $0.6 이었어요.
          </p>
          {run.isError ? (
            <p role="alert">
              Eval 을 띄우지 못했어요. 작업 저장소에 {workflow} 가 있는지는 <Link to={SETTINGS_SYSTEM_PATH}>설치 점검</Link>에서, 토큰에 Actions 쓰기 권한이 있는지는 <Link to={TOKEN_PATH}>토큰</Link>{" "}
              화면에서 확인해 주세요.
            </p>
          ) : (
            <></>
          )}
        </ConfirmDialog>
      ) : (
        <></>
      )}
    </>
  );
}
