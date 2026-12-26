import type { Issue } from "@/types/github/issue";
import type { PullRequest } from "@/types/github/pull-request";
import type { WorkflowRun } from "@/types/github/workflow-run";

/** 보드를 그리는 데 읽는 것입니다. */
export interface Board {
  readonly issues: readonly Issue[];
  readonly pullRequests: readonly PullRequest[];
  readonly runs: readonly WorkflowRun[];
  // 착수했지만 작업 중이 아닌 이슈 중 엔진의 질문 뒤에 사람이 답한 이슈
  readonly repliedIssueNumbers: readonly number[];
}
