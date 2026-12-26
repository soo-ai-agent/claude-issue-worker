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
