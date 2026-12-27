import type { TestVerdict } from "@/features/tests/types/test-verdict";

export interface CaptureResultHead {
  verdict: TestVerdict;
  uploadedAt: string;
  captureCount: number;
  runId: number | null;
}
