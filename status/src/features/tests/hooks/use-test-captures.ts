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
import {
  groupShotsByKind,
  getOrderedShots,
  makeShots,
  getUnshownCaptures,
} from "@/features/tests/utils/capture-shots";
import { getTestedPrs } from "@/features/tests/utils/pr-list";
import { readTestSteps, readVerdict } from "@/features/tests/utils/tests";
export type TestCapturesView =
  | { status: "pending" }
  | { status: "error"; error: Error }
  | { status: "absent" }
  | { status: "empty" }
  | {
      status: "success";
      prs: number[];
      picked: number;
      pick: (pr: number) => void;
      isResultPending: boolean;
      resultError: Error | null;
      head: CaptureResultHead | null;
      hasNoCapture: boolean;
      isCapturePending: boolean;
      groups: CaptureGroup[];
      shots: CaptureShot[];
      files: Capture[];
      viewingIndex: number;
      view: (name: string) => void;
      move: (index: number) => void;
      close: () => void;
    };

const NO_NAMES: string[] = [];

export function useTestCaptures(): TestCapturesView {
  const tests = useTestRows();
  const prs = getTestedPrs(tests.status === "success" ? tests.rows : []);
  const pickedPr = usePickedPr(prs);
  const resultQuery = useGetTestResult(pickedPr.picked);
  const uploadedAt = resultQuery.data?.at ?? "";
  const reportQuery = useGetTestFile(
    resultQuery.data ? pickedPr.picked : null,
    uploadedAt,
    "report.md",
  );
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
    name,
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
    prs,
    picked: pickedPr.picked,
    pick: pickedPr.pick,
    isResultPending: resultQuery.isPending,
    resultError: resultQuery.isError ? resultQuery.error : null,
    head:
      result === null
        ? null
        : {
            verdict: readVerdict(result.verdict),
            uploadedAt: result.at,
            captureCount: result.captures.length,
            runId: result.run,
          },
    hasNoCapture: resultQuery.isSuccess && (result === null || result.captures.length === 0),
    isCapturePending: captures.some((capture) => capture.isPending),
    groups,
    shots,
    files: getUnshownCaptures(captures),
    viewingIndex: shots.findIndex((shot) => shot.name === viewing),
    view: setViewing,
    move,
    close,
  };
}
