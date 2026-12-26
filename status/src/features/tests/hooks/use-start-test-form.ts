import type { UseMutationResult } from "@tanstack/react-query";
import { useState } from "react";

import { useStartTest } from "@/features/tests/hooks/use-start-test";

export interface StartTestFormView {
  readonly pr: string;
  readonly changePr: (pr: string) => void;
  readonly submit: () => void;
  readonly isStarting: boolean;
  readonly isStarted: boolean;
  readonly error: Error | null;
}

export function useStartTestForm(): StartTestFormView {
  const start: UseMutationResult<void, Error, number> = useStartTest();
  const [pr, setPr] = useState<string>("");

  function submit(): void {
    start.mutate(Number(pr));
  }

  return { pr: pr, changePr: setPr, submit: submit, isStarting: start.isPending, isStarted: start.isSuccess, error: start.error };
}
