import type { TestRow } from "@/features/tests/types/test-row";
import type { TestVerdict } from "@/features/tests/types/test-verdict";

/** 개요 탭이 그리는 판정 모음입니다. */
export interface TestsSummary {
  readonly counts: Record<TestVerdict, number>;
  // 끝난 실행 수
  readonly finished: number;
  // 판정이 난 실행 가운데 통과한 비율(%). 판정이 난 실행이 없으면 null
  readonly passPercent: number | null;
  readonly running: readonly TestRow[];
  // 마지막으로 끝난 실행. 없으면 null
  readonly lastFinished: TestRow | null;
}
