import type { TestVerdict } from "@/features/tests/types/test-verdict";

export interface CaptureResultHead {
  readonly verdict: TestVerdict;
  readonly at: string;
  readonly captureCount: number;
  readonly run: number | null;
}
