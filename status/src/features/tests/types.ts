import type { CaptureKind, TestStep } from "@/features/tests/utils/tests";
import type { CatalogFile } from "@/features/tests/utils/test-catalog";
import type { Comment, WorkflowRun } from "@/types/github";

export interface CaptureGroup {
  kind: CaptureKind;
  title: string;
  shots: CaptureShot[];
}

export interface CaptureResultHead {
  verdict: TestVerdict;
  uploadedAt: string;
  captureCount: number;
  runId: number | null;
}

export interface CaptureShot extends ViewerImage {
  step: TestStep | null;
}

export interface Capture {
  name: string;
  isPending: boolean;
  loaded: LoadedCapture | null;
}

export interface CatalogGroup {
  title: string;
  heading: string;
  hint: string | null;
  hasCaptureLink: boolean;
  files: CatalogFile[];
}

export interface ImageSize {
  width: number;
  height: number;
}

export interface LoadedCapture {
  blob: Blob;
  size: ImageSize | null;
}

export enum StepsNote {
  PENDING = "PENDING",
  FAILED = "FAILED",
  NONE_WRITTEN = "NONE_WRITTEN",
  NOTHING = "NOTHING",
}

export interface TestReport {
  id: number;
  htmlUrl: string;
  createdAt: string;
  headline: string;
  body: string;
}

export interface TestRow {
  run: WorkflowRun;
  pr: number | null;
  comment: Comment | undefined;
  verdict: TestVerdict;
}

export enum TestVerdict {
  PASSED = "PASSED",
  FAILED = "FAILED",
  BLOCKED = "BLOCKED",
  NONE = "NONE",
}

export interface TestsSummary {
  counts: Record<TestVerdict, number>;
  finishedCount: number;
  passPercent: number | null;
  running: TestRow[];
  lastFinished: TestRow | null;
}

export interface UnmatchedStep {
  name: string;
  pr: number;
  steps: string[];
}

export interface ViewerImage {
  name: string;
  title: string;
  blob: Blob;
  width: number;
  height: number;
}
