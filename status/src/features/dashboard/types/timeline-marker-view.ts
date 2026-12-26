import type { TimelineEvent } from "@/features/dashboard/types/timeline-event";

/** 가까운 기록을 묶은 점 하나와 그 자리(표 왼쪽 끝에서의 백분율)입니다. */
export interface TimelineMarkerView {
  readonly left: string;
  readonly events: readonly TimelineEvent[];
}
