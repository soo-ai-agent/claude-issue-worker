import type { IssueEvent } from "@/types/github/issue-event";

/** 저장소 전체 기록에는 어느 이슈의 것인지가 함께 옵니다. */
export type RepositoryIssueEvent = IssueEvent & { readonly issue: { readonly number: number } };
