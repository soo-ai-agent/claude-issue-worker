import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import { useState } from "react";

import { useGetSettings } from "@/features/eval/hooks/use-get-settings";
import { useRunEval } from "@/features/eval/hooks/use-run-eval";
import { getEvalWorkflow } from "@/features/eval/utils/workflow";
import type { SettingsFile } from "@/lib/github/settings";

export interface RunEvalDialogButtonView {
  readonly isOpen: boolean;
  readonly open: () => void;
  readonly close: () => void;
  readonly confirm: () => void;
  readonly workflow: string;
  readonly isPending: boolean;
  readonly isFailed: boolean;
  readonly isStarted: boolean;
}

export function useRunEvalDialogButton(): RunEvalDialogButtonView {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const runEval: UseMutationResult<void, Error, string> = useRunEval();
  const settingsQuery: UseQueryResult<SettingsFile, Error> = useGetSettings();
  const workflow: string = getEvalWorkflow(settingsQuery.data?.values ?? {});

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
