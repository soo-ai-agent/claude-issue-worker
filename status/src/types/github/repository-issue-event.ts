import type { IssueEvent } from "@/types/github/issue-event";

export type RepositoryIssueEvent = IssueEvent & { issue: { number: number } };
