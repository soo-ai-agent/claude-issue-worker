import type { CaptureShot } from "@/features/tests/types/capture-shot";
import type { CaptureKind } from "@/features/tests/utils/tests";

/** 종류(웹 화면, 모바일 화면)가 같은 캡처 묶음입니다. */
export interface CaptureGroup {
  readonly kind: CaptureKind;
  readonly title: string;
  readonly shots: readonly CaptureShot[];
}
