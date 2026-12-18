import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fetchTimeline, timelineQueryKeys } from "@/api/timeline";
import { RELOAD_INTERVAL_MS } from "@/config/dashboard";
import type { TimelineSource } from "@/types/dashboard";

export function useGetTimeline(): UseQueryResult<TimelineSource, Error> {
  return useQuery({
    queryKey: timelineQueryKeys.timeline,
    queryFn: fetchTimeline,
    refetchInterval: RELOAD_INTERVAL_MS,
  });
}
