import { useState } from "react";

import { useGetSettings } from "@/features/eval/hooks/use-get-settings";
import { useRunEval } from "@/features/eval/hooks/use-run-eval";
import { getEvalWorkflow } from "@/features/eval/utils/workflow";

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
  const [isOpen, setIsOpen] = useState(false);
  const runEval = useRunEval();
  const settingsQuery = useGetSettings();
  const workflow = getEvalWorkflow(settingsQuery.data?.values ?? {});

  function open() {
    setIsOpen(true);
  }

  function close() {
    setIsOpen(false);
  }

  function confirm() {
    runEval.mutate(workflow, { onSuccess: close });
  }

  return { isOpen: isOpen, open: open, close: close, confirm: confirm, workflow: workflow, isPending: runEval.isPending, isFailed: runEval.isError, isStarted: runEval.isSuccess };
}
