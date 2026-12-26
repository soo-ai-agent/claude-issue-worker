import type { RoleKey } from "@/config/engine";
import type { LogRowTarget } from "@/features/logs/types/log-row-target";
import type { LogRunState } from "@/features/logs/types/log-run-state";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { LogFile } from "@/types/log-file";

/**
 * 로그 목록의 한 줄입니다. 보통 로그 하나지만, 주기 점검(착수·지켜보기·정리)은 같은 실행의 로그를 한 줄로 묶어요.
 * 로그가 아직 없는 실행(도는 중이거나 엔진이 로그를 못 올린 실행)도 한 줄이에요.
 */
export interface LogRow {
  readonly key: string;
  readonly runId: number;
  // 주기 점검으로 묶은 줄은 첫 로그의 역할
  readonly role: RoleKey;
  // 주기 점검이면 착수·지켜보기·정리 순서. 로그가 없는 실행이면 비어 있어요
  readonly files: readonly LogFile[];
  // 최근 실행 목록에서 찾은 GitHub 실행. 오래돼 목록에 없으면 null
  readonly run: WorkflowRun | null;
  // 이 실행의 마지막 시도인지. 다시 돌리기와 취소는 마지막 시도 줄에만 둬요
  readonly isLatestAttempt: boolean;
  readonly isPeriodic: boolean;
  // 시작 시각(ISO). 모르면 null
  readonly started: string | null;
  // 모르면 null
  readonly state: LogRunState | null;
  readonly target: LogRowTarget | null;
  // 기반 이슈 번호. PR 로 돈 테스터·리뷰어도 어느 이슈의 일인지 알아요. 모르면 null
  readonly issue: number | null;
}
