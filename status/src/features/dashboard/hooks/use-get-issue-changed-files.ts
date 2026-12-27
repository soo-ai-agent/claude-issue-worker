import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { getIssueCodeRef } from "@/features/dashboard/utils/code-ref";
import { issueChangedFilesOptions } from "@/lib/github/issue";
import type { IssueDetail, ChangedFile } from "@/types/shared";

export function useGetIssueChangedFiles(
  detail: IssueDetail | null,
): UseQueryResult<ChangedFile[], Error> {
  return useQuery(issueChangedFilesOptions(detail, detail === null ? "" : getIssueCodeRef(detail)));
}
