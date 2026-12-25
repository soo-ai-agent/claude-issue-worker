import type { RoleKey } from "@/config/engine";
import type { WorkflowRun } from "@/types/github";

/** claude-logs 브랜치의 실행 하나입니다. .log 는 늘 있고 .jsonl 은 Claude 를 부른 역할만 있어요. */
export interface LogFile {
  readonly role: RoleKey;
  readonly runId: number;
  readonly attempt: number;
  readonly hasJsonl: boolean;
  // .log 의 바이트 수
  readonly size: number;
}

/** 로그 브랜치 트리를 읽은 결과입니다. truncated 면 GitHub 이 트리를 잘라 줘서 일부가 빠졌어요. */
export interface LogList {
  readonly files: LogFile[];
  readonly truncated: boolean;
}

/** .log 첫 줄의 머리말입니다. */
export interface LogHeader {
  readonly role: string;
  readonly runId: number;
  readonly attempt: number;
  // "issue#5", "pr#10". 대상이 없으면 null
  readonly target: string | null;
  // 이 실행이 다룬 이슈 번호. 옛 로그나 이슈를 모르는 실행은 null
  readonly issue: number | null;
  // success, failure, cancelled
  readonly status: string;
  readonly started: string;
  readonly finished: string;
  // 이 실행에서 한 일 한 문장. 엔진이 남기지 않은 옛 로그는 null
  readonly did: string | null;
}

export interface LogLine {
  // 1부터. 머리말 줄은 세지 않아요
  readonly number: number;
  readonly text: string;
  readonly isError: boolean;
}

export interface LogTarget {
  readonly kind: "issue" | "pr";
  readonly number: number;
}

/** 「대화로 작업」 실행의 대상이에요. 실행 이름 "claude-workspace <이름>/<스레드>" 에서 읽어요. */
export interface WorkspaceTarget {
  readonly kind: "workspace";
  readonly name: string;
  // 스레드가 없으면 null
  readonly thread: string | null;
}

/** 로그 목록 한 줄의 대상입니다. */
export type LogRowTarget = LogTarget | WorkspaceTarget;

/** 실행의 진행 상태와 결론이에요. GitHub 실행이나 로그 머리말에서 읽어요. */
export interface LogRunState {
  readonly status: string;
  readonly conclusion: string | null;
}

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

/** 날짜 제목 아래 묶인 줄들입니다. */
export interface LogDay {
  // "오늘", "어제", "12월 19일". 시각을 모르면 "날짜 모름"
  readonly label: string;
  readonly rows: readonly LogRow[];
}
