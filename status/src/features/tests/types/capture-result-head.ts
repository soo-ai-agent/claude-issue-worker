import type { TestVerdict } from "@/features/tests/types/test-verdict";

export interface CaptureResultHead {
  readonly verdict: TestVerdict;
  readonly uploadedAt: string;
  readonly captureCount: number;
  readonly runId: number | null;
}
