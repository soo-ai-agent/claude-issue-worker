/** 커밋 상태(statuses API) 하나입니다. 필드 이름은 GitHub 것 그대로예요. */
export interface CommitStatus {
  readonly id: number;
  readonly context: string;
  // pending, success, failure, error
  readonly state: string;
  readonly target_url: string | null;
}
