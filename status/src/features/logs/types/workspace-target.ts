/** 「대화로 작업」 실행의 대상이에요. 실행 이름 "claude-workspace <이름>/<스레드>" 에서 읽어요. */
export interface WorkspaceTarget {
  readonly kind: "workspace";
  readonly name: string;
  // 스레드가 없으면 null
  readonly thread: string | null;
}
