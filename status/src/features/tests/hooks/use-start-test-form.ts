import type { UseMutationResult } from "@tanstack/react-query";
import { useState } from "react";

import { useStartTest } from "@/features/tests/hooks/use-start-test";

export interface StartTestFormView {
  // 칸에 적은 PR 번호
  readonly pr: string;
  readonly changePr: (pr: string) => void;
  readonly submit: () => void;
  readonly isStarting: boolean;
  readonly isStarted: boolean;
  // 띄우지 못했으면 그 오류
  readonly error: Error | null;
}

/** 「PR 테스트하기」 칸의 입력값과 테스트 띄우기입니다. */
export function useStartTestForm(): StartTestFormView {
  const start: UseMutationResult<void, Error, number> = useStartTest();
  const [pr, setPr] = useState<string>("");

  function submit(): void {
    start.mutate(Number(pr));
  }

  return { pr: pr, changePr: setPr, submit: submit, isStarting: start.isPending, isStarted: start.isSuccess, error: start.error };
}
