import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fileTextOptions } from "@/lib/github/workspace";

export function useGetFileText(branch: string, path: string | null): UseQueryResult<string, Error> {
  return useQuery(fileTextOptions(branch, path));
}
