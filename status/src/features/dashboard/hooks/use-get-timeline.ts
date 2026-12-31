import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import type { TimelineSource } from "@/types/timeline-source";
import { timelineOptions } from "@/features/dashboard/api/timeline";

export function useGetTimeline(): UseQueryResult<TimelineSource, Error> {
  return useQuery(timelineOptions());
}
