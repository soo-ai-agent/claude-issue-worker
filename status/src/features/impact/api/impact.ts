import { queryOptions } from "@tanstack/react-query";

import { RELOAD_INTERVAL_MS } from "@/config/refresh-interval";
import { parseImpact } from "@/features/impact/utils/impact";
import { fetchTestFile, testQueryKeys } from "@/lib/github/tests";

export function impactOptions(pr: number, isOpen: boolean) {
  return queryOptions({
    queryKey: testQueryKeys.impact(pr),
    queryFn: async () => {
      const text = await fetchTestFile(pr, "impact.json");
      return text === null ? null : parseImpact(text);
    },
    refetchInterval: isOpen ? RELOAD_INTERVAL_MS : false,
  });
}
