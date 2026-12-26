import type { ViewerImage } from "@/features/tests/types/viewer-image";
import type { TestStep } from "@/features/tests/utils/tests";

export interface CaptureShot extends ViewerImage {
  readonly step: TestStep | null;
}
