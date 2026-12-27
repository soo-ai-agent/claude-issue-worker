import type { CaptureShot } from "@/features/tests/types/capture-shot";
import type { CaptureKind } from "@/features/tests/utils/tests";

export interface CaptureGroup {
  kind: CaptureKind;
  title: string;
  shots: CaptureShot[];
}
