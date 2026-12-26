import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import { useState } from "react";

import { useGetSettings } from "@/features/eval/hooks/use-get-settings";
import { useRunEval } from "@/features/eval/hooks/use-run-eval";
import { evalWorkflowOf } from "@/features/eval/utils/workflow";
import type { SettingsFile } from "@/lib/github/settings";

export interface RunEvalDialogButtonView {
  readonly isOpen: boolean;
  readonly open: () => void;
  readonly close: () => void;
  readonly confirm: () => void;
  // 띄울 Eval 워크플로 파일 이름. 설정을 아직 못 읽었으면 기본 이름이다
  readonly workflow: string;
  readonly isPending: boolean;
  readonly isFailed: boolean;
  // 띄우는 데 성공했다. 버튼 옆에 알린다
  readonly isStarted: boolean;
}

/** 「Eval 돌리기」 버튼과 확인 창의 열림 상태, Eval 띄우기입니다. 띄우면 창을 닫아요. */
export function useRunEvalDialogButton(): RunEvalDialogButtonView {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const runEval: UseMutationResult<void, Error, string> = useRunEval();
  const settingsQuery: UseQueryResult<SettingsFile, Error> = useGetSettings();
  // 설정은 보조 조회다. 없으면 기본 워크플로 이름으로 띄운다
  const workflow: string = evalWorkflowOf(settingsQuery.data?.values ?? {});

  function open(): void {
    setIsOpen(true);
  }

  function close(): void {
    setIsOpen(false);
  }

  function confirm(): void {
    runEval.mutate(workflow, { onSuccess: close });
  }

  return { isOpen: isOpen, open: open, close: close, confirm: confirm, workflow: workflow, isPending: runEval.isPending, isFailed: runEval.isError, isStarted: runEval.isSuccess };
}
