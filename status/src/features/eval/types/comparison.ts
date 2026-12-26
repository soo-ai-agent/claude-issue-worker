import type { CaseDiff } from "@/features/eval/types/case-diff";
import type { EvalSummary } from "@/features/eval/types/eval-summary";
import type { MatrixColumn } from "@/features/eval/types/matrix-column";
import type { RateRow } from "@/features/eval/types/rate-row";

/** 후보 결과를 기준 결과와 견준 것입니다. */
export interface Comparison {
  // 견줄 수 있는 기준 결과. 조건이 다르거나 한쪽이 막음(일부만 돎)이면 null 이고, 칸의 회귀를 세지 않는다
  readonly comparable: EvalSummary | null;
  // 후보나 기준이 막음이다
  readonly isBlocked: boolean;
  readonly columns: readonly MatrixColumn[];
  readonly diffs: readonly CaseDiff[];
  // 기준보다 떨어진 칸 수
  readonly regressions: number;
  readonly needsReview: boolean;
  // 떨어진 칸이 있는 사례 이름
  readonly regressedNames: readonly string[];
  // 실패 로그로 스킬을 고칠 수 있다(후보가 기본 브랜치 최신이고 실패가 있다)
  readonly canFix: boolean;
  readonly candidateLabel: string;
  // 기준이 없으면 null
  readonly baselineLabel: string | null;
  // 평가 항목마다 후보와 기준의 점수
  readonly axes: readonly RateRow[];
  // 이 화면이 읽은 결과 파일 경로
  readonly sources: readonly string[];
}
