import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { timelineOptions } from "@/features/dashboard/api/timeline";
import type { TimelineSource } from "@/types/timeline-source";

export function useGetTimeline(): UseQueryResult<TimelineSource, Error> {
  return useQuery(timelineOptions());
}
