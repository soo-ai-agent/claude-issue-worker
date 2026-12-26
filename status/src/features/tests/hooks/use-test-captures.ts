import type { UseQueryResult } from "@tanstack/react-query";
import { useState } from "react";

import { useGetCaptures } from "@/features/tests/hooks/use-get-captures";
import { useGetTestFile } from "@/features/tests/hooks/use-get-test-file";
import { useGetTestResult } from "@/features/tests/hooks/use-get-test-result";
import { type PickedPr, usePickedPr } from "@/features/tests/hooks/use-picked-pr";
import { type TestRowsView, useTestRows } from "@/features/tests/hooks/use-test-rows";
import type { Capture } from "@/features/tests/types/capture";
import type { CaptureGroup } from "@/features/tests/types/capture-group";
import type { CaptureResultHead } from "@/features/tests/types/capture-result-head";
import type { CaptureShot } from "@/features/tests/types/capture-shot";
import type { LoadedCapture } from "@/features/tests/types/loaded-capture";
import { captureGroupsOf, orderedShotsOf, shotsOf, undrawnCapturesOf } from "@/features/tests/utils/capture-shots";
import { testedPrsOf } from "@/features/tests/utils/pr-list";
import { type TestStep, testStepsOf, verdictOfWord } from "@/features/tests/utils/tests";
import type { TestResult } from "@/types/test-result";

export type TestCapturesView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | { readonly status: "absent" }
  | { readonly status: "empty" }
  | {
    readonly status: "success";
    readonly prs: readonly number[];
    readonly picked: number;
    readonly pick: (pr: number) => void;
    readonly isResultPending: boolean;
    readonly resultError: Error | null;
    readonly head: CaptureResultHead | null;
    readonly hasNoCapture: boolean;
    readonly isCapturePending: boolean;
    readonly groups: readonly CaptureGroup[];
    readonly shots: readonly CaptureShot[];
    readonly files: readonly Capture[];
    readonly viewingIndex: number;
    readonly view: (name: string) => void;
    readonly move: (index: number) => void;
    readonly close: () => void;
  };

const NO_NAMES: readonly string[] = [];

export function useTestCaptures(): TestCapturesView {
  const tests: TestRowsView = useTestRows();
  const prs: number[] = testedPrsOf(tests.status === "success" ? tests.rows : []);
  const pickedPr: PickedPr = usePickedPr(prs);
  const resultQuery: UseQueryResult<TestResult | null, Error> = useGetTestResult(pickedPr.picked);
  const at: string = resultQuery.data?.at ?? "";
  const reportQuery: UseQueryResult<string | null, Error> = useGetTestFile(resultQuery.data ? pickedPr.picked : null, at, "report.md");
  const names: readonly string[] = resultQuery.data?.captures ?? NO_NAMES;
  const captureQueries: UseQueryResult<LoadedCapture, Error>[] = useGetCaptures(pickedPr.picked, at, names);
  const [viewing, setViewing] = useState<string | null>(null);

  function close(): void {
    setViewing(null);
  }

  if (tests.status !== "success") {
    return tests;
  }
  if (pickedPr.picked === null) {
    return { status: "empty" };
  }
  const result: TestResult | null = resultQuery.data ?? null;
  const captures: Capture[] = names.map((name: string, index: number): Capture => ({
    name: name,
    isPending: captureQueries[index].isPending,
    loaded: captureQueries[index].data ?? null,
  }));
  const steps: TestStep[] = testStepsOf(reportQuery.data ?? "");
  const groups: CaptureGroup[] = captureGroupsOf(shotsOf(captures, steps));
  const shots: CaptureShot[] = orderedShotsOf(groups);

  const move: (index: number) => void = (index: number): void => {
    setViewing(shots[index].name);
  };

  return {
    status: "success",
    prs: prs,
    picked: pickedPr.picked,
    pick: pickedPr.pick,
    isResultPending: resultQuery.isPending,
    resultError: resultQuery.isError ? resultQuery.error : null,
    head: result === null ? null : { verdict: verdictOfWord(result.verdict), at: result.at, captureCount: result.captures.length, run: result.run },
    hasNoCapture: resultQuery.isSuccess && (result === null || result.captures.length === 0),
    isCapturePending: captures.some((capture: Capture): boolean => capture.isPending),
    groups: groups,
    shots: shots,
    files: undrawnCapturesOf(captures),
    viewingIndex: shots.findIndex((shot: CaptureShot): boolean => shot.name === viewing),
    view: setViewing,
    move: move,
    close: close,
  };
}
