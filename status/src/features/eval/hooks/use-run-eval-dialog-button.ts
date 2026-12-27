import { useState } from "react";

import { useGetSettings } from "@/features/eval/hooks/use-get-settings";
import { useRunEval } from "@/features/eval/hooks/use-run-eval";
import { getEvalWorkflow } from "@/features/eval/utils/workflow";

export interface RunEvalDialogButtonView {
  isOpen: boolean;
  open: () => void;
  close: () => void;
  confirm: () => void;
  workflow: string;
  isPending: boolean;
  isFailed: boolean;
  isStarted: boolean;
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

  return {
    isOpen,
    open,
    close,
    confirm,
    workflow,
    isPending: runEval.isPending,
    isFailed: runEval.isError,
    isStarted: runEval.isSuccess,
  };
}
