import type { ViewerImage } from "@/features/tests/types/viewer-image";
import type { TestStep } from "@/features/tests/utils/tests";

/** 그림으로 읽힌 캡처입니다. 보고에서 찾은 테스트가 있으면 함께 둬요. */
export interface CaptureShot extends ViewerImage {
  readonly step: TestStep | null;
}
