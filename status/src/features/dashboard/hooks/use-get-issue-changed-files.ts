import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { getIssueCodeRef } from "@/features/dashboard/utils/code-ref";
import { issueChangedFilesOptions } from "@/lib/github/issue";
import type { IssueDetail } from "@/types/issue-detail";
import type { ChangedFile } from "@/types/changed-file";

export function useGetIssueChangedFiles(detail: IssueDetail | null): UseQueryResult<readonly ChangedFile[], Error> {
  return useQuery(issueChangedFilesOptions(detail, detail === null ? "" : getIssueCodeRef(detail)));
}
