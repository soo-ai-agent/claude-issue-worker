import type { JSX } from "react";

import { Button } from "@/components/ui/button";
import { REPOSITORY } from "@/config/dashboard";
import { RunEvalDialog } from "@/features/eval/components/run-eval-dialog";
import { type RunEvalDialogButtonView, useRunEvalDialogButton } from "@/features/eval/hooks/use-run-eval-dialog-button";
import styles from "./eval-board.module.css";

/** 「Eval 돌리기」 버튼입니다. 띄우고 나면 버튼 옆에 알려요. */
export function RunEvalDialogButton(): JSX.Element {
  const run: RunEvalDialogButtonView = useRunEvalDialogButton();
  return (
    <>
      {run.isStarted
        ? (
          <span className={styles.note}>
            Eval 을 띄웠어요. 몇 분 뒤 결과가 쌓이면 새로 고쳐 주세요.{" "}
            <a href={`https://github.com/${REPOSITORY}/actions/workflows/${run.workflow}`}>GitHub 에서 보기</a>
          </span>
        )
        : null}
      <Button onClick={run.open}>Eval 돌리기</Button>
      {run.isOpen
        ? <RunEvalDialog workflow={run.workflow} isPending={run.isPending} isFailed={run.isFailed} onConfirm={run.confirm} onClose={run.close} />
        : null}
    </>
  );
}
