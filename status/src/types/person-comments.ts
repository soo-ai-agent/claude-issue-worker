import type { IssueDetail } from "@/types/issue-detail";

/** 이슈와 그 PR 의 코멘트만 든 묶음입니다. 목록 화면이 사람 확인이 필요한 까닭을 읽을 때 써요. */
export type PersonComments = Pick<IssueDetail, "comments" | "pullRequestComments">;
