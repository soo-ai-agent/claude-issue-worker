import type { IssueDetail } from "@/types/issue-detail";

export type PersonComments = Pick<IssueDetail, "comments" | "pullRequestComments">;
