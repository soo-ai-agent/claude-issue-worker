import { queryOptions } from "@tanstack/react-query";

import { RELOAD_INTERVAL_MS } from "@/config/refresh-interval";
import type { Impact } from "@/features/impact/types/impact";
import { parseImpact } from "@/features/impact/utils/impact";
import { fetchTestFile, testQueryKeys } from "@/lib/github/tests";

export function impactOptions(pr: number, isOpen: boolean) {
  return queryOptions({
    queryKey: testQueryKeys.impact(pr),
    queryFn: async (): Promise<Impact | null> => {
      const text: string | null = await fetchTestFile(pr, "impact.json");
      return text === null ? null : parseImpact(text);
    },
    refetchInterval: isOpen ? RELOAD_INTERVAL_MS : false,
  });
}
