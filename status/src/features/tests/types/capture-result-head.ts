import type { TestVerdict } from "@/features/tests/types/test-verdict";

/** 캡처 탭 머리에 보이는, 고른 PR 의 마지막 테스트 결과입니다. */
export interface CaptureResultHead {
  readonly verdict: TestVerdict;
  // 결과를 올린 때
  readonly at: string;
  readonly captureCount: number;
  // 실행 번호. 예전 결과에는 없다
  readonly run: number | null;
}
