import { useState } from "react";

import { useStartTest } from "@/features/tests/hooks/use-start-test";

export interface StartTestFormView {
  pr: string;
  changePr: (pr: string) => void;
  submit: () => void;
  isStarting: boolean;
  isStarted: boolean;
  error: Error | null;
}

export function useStartTestForm(): StartTestFormView {
  const start = useStartTest();
  const [pr, setPr] = useState("");

  function submit() {
    start.mutate(Number(pr));
  }

  return {
    pr,
    changePr: setPr,
    submit,
    isStarting: start.isPending,
    isStarted: start.isSuccess,
    error: start.error,
  };
}
