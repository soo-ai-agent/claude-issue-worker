import { useState } from "react";

import { useGetCaptures } from "@/features/tests/hooks/use-get-captures";
import { useGetTestFile } from "@/features/tests/hooks/use-get-test-file";
import { useGetTestResult } from "@/features/tests/hooks/use-get-test-result";
import { usePickedPr } from "@/features/tests/hooks/use-picked-pr";
import { useTestRows } from "@/features/tests/hooks/use-test-rows";
import type { Capture } from "@/features/tests/types/capture";
import type { CaptureGroup } from "@/features/tests/types/capture-group";
import type { CaptureResultHead } from "@/features/tests/types/capture-result-head";
import type { CaptureShot } from "@/features/tests/types/capture-shot";
import { groupShotsByKind, getOrderedShots, makeShots, getUnshownCaptures } from "@/features/tests/utils/capture-shots";
import { getTestedPrs } from "@/features/tests/utils/pr-list";
import { readTestSteps, readVerdict } from "@/features/tests/utils/tests";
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
  const tests = useTestRows();
  const prs = getTestedPrs(tests.status === "success" ? tests.rows : []);
  const pickedPr = usePickedPr(prs);
  const resultQuery = useGetTestResult(pickedPr.picked);
  const uploadedAt = resultQuery.data?.at ?? "";
  const reportQuery = useGetTestFile(resultQuery.data ? pickedPr.picked : null, uploadedAt, "report.md");
  const names = resultQuery.data?.captures ?? NO_NAMES;
  const captureQueries = useGetCaptures(pickedPr.picked, uploadedAt, names);
  const [viewing, setViewing] = useState<string | null>(null);

  function close() {
    setViewing(null);
  }

  if (tests.status !== "success") {
    return tests;
  }
  if (pickedPr.picked === null) {
    return { status: "empty" };
  }
  const result = resultQuery.data ?? null;
  const captures = names.map((name, index): Capture => ({
    name: name,
    isPending: captureQueries[index].isPending,
    loaded: captureQueries[index].data ?? null,
  }));
  const steps = readTestSteps(reportQuery.data ?? "");
  const groups = groupShotsByKind(makeShots(captures, steps));
  const shots = getOrderedShots(groups);

  const move: (index: number) => void = (index: number) => {
    setViewing(shots[index].name);
  };

  return {
    status: "success",
    prs: prs,
    picked: pickedPr.picked,
    pick: pickedPr.pick,
    isResultPending: resultQuery.isPending,
    resultError: resultQuery.isError ? resultQuery.error : null,
    head: result === null ? null : { verdict: readVerdict(result.verdict), uploadedAt: result.at, captureCount: result.captures.length, runId: result.run },
    hasNoCapture: resultQuery.isSuccess && (result === null || result.captures.length === 0),
    isCapturePending: captures.some((capture) => capture.isPending),
    groups: groups,
    shots: shots,
    files: getUnshownCaptures(captures),
    viewingIndex: shots.findIndex((shot) => shot.name === viewing),
    view: setViewing,
    move: move,
    close: close,
  };
}
