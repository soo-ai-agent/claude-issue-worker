import type { JSX } from "react";

import { StatusBadge } from "@/components/ui/status-badge";
import type { TimelineEvent } from "@/features/dashboard/types/timeline-event";
import type { TimelineLane } from "@/features/dashboard/types/timeline-lane";
import { STAGE_TEXT } from "@/features/dashboard/utils/stage";
import { toneOfStage } from "@/features/dashboard/utils/status-tone";
import { laneKeyText } from "@/features/dashboard/utils/timeline-chart";
import styles from "./timeline-list.module.css";

/** 타임라인 줄의 왼쪽 칸입니다. 번호와 제목, 지금 단계를 적어요. */
export function TimelineLaneLabel({ lane }: { readonly lane: TimelineLane }): JSX.Element {
  // 보드에 카드가 없는 번호(오래된 PR 등)와 엔진 줄은 제목이 없어, 마지막 기록을 흐린 글로 붙여 무슨 줄인지 알린다.
  // PR 이면 번호 앞에 "PR" 을 붙여 이슈 번호와 헷갈리지 않게 한다
  if (lane.card === null) {
    const last: TimelineEvent = lane.events[lane.events.length - 1];
    return (
      <span className={styles.label}>
        <span className={styles.key}>{laneKeyText(lane)}</span>
        <span className={styles.lastText} title={last.text}>{last.text}</span>
      </span>
    );
  }
  return (
    <span className={styles.label}>
      <span className={styles.key}>{lane.key}</span>
      <span className={styles.title}>{lane.card.issue.title}</span>
      <StatusBadge tone={toneOfStage(lane.card.state)} label={STAGE_TEXT[lane.card.state.stage]} />
    </span>
  );
}
