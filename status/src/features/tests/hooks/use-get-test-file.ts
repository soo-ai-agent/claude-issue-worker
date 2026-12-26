import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { testFileOptions } from "@/lib/github/tests";

export function useGetTestFile(pr: number | null, at: string, name: string): UseQueryResult<string | null, Error> {
  return useQuery(testFileOptions(pr, at, name));
}
