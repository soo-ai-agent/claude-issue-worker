/** 이슈 목록의 한 줄에서 사람이 먼저 할 일로 가는 링크입니다. */
export interface IssueRowAction {
  readonly label: string;
  readonly path: string;
}
