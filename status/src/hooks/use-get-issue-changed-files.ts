import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import type { IssueDetail } from "@/types/issue-detail";
import type { ChangedFile } from "@/types/changed-file";
import { issueChangedFilesOptions } from "@/lib/github/issue";

export function useGetIssueChangedFiles(detail: IssueDetail | null, ref: string): UseQueryResult<ChangedFile[], Error> {
  return useQuery(issueChangedFilesOptions(detail, ref));
}
