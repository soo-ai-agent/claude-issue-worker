import type { IssueEvent } from "@/types/github/issue-event";

export type RepositoryIssueEvent = IssueEvent & { readonly issue: { readonly number: number } };
