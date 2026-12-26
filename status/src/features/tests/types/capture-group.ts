import type { CaptureShot } from "@/features/tests/types/capture-shot";
import type { CaptureKind } from "@/features/tests/utils/tests";

export interface CaptureGroup {
  readonly kind: CaptureKind;
  readonly title: string;
  readonly shots: readonly CaptureShot[];
}
