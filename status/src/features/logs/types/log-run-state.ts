/** 실행의 진행 상태와 결론이에요. GitHub 실행이나 로그 머리말에서 읽어요. */
export interface LogRunState {
  readonly status: string;
  readonly conclusion: string | null;
}
