import type { JSX } from "react";

import { StatusBadge } from "@/components/ui/status-badge";
import type { TimelineEvent } from "@/features/dashboard/types/timeline-event";
import type { TimelineLane } from "@/features/dashboard/types/timeline-lane";
import { STAGE_TEXT } from "@/features/dashboard/utils/stage";
import { getStageTone } from "@/features/dashboard/utils/status-tone";
import { getLaneName } from "@/features/dashboard/utils/timeline-chart";
import styles from "./timeline-list.module.css";

export function TimelineLaneLabel({ lane }: { readonly lane: TimelineLane }): JSX.Element {
  if (lane.card === null) {
    const lastEvent: TimelineEvent = lane.events[lane.events.length - 1];
    return (
      <span className={styles.label}>
        <span className={styles.key}>{getLaneName(lane)}</span>
        <span className={styles.lastText} title={lastEvent.text}>{lastEvent.text}</span>
      </span>
    );
  }
  return (
    <span className={styles.label}>
      <span className={styles.key}>{lane.key}</span>
      <span className={styles.title}>{lane.card.issue.title}</span>
      <StatusBadge tone={getStageTone(lane.card.state)} label={STAGE_TEXT[lane.card.state.stage]} />
    </span>
  );
}
