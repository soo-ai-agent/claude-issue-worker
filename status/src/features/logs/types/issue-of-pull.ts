/** PR 번호로 기반 이슈 번호를 찾는 함수입니다. 모르면 null 을 돌려줘요. */
export type IssueOfPull = (pullNumber: number) => number | null;
