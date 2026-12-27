import { StatusBadge } from "@/components/ui/status-badge";
import type { TimelineLane } from "@/features/dashboard/types/timeline-lane";
import { STAGE_TEXT } from "@/features/dashboard/utils/stage";
import { getStageTone } from "@/features/dashboard/utils/status-tone";
import { getLaneName } from "@/features/dashboard/utils/timeline-chart";
import styles from "./timeline-list.module.css";

export function TimelineLaneLabel({ lane }: { lane: TimelineLane }) {
  if (lane.card === null) {
    const lastEvent = lane.events[lane.events.length - 1];
    return (
      <span className={styles.label}>
        <span className={styles.key}>{getLaneName(lane)}</span>
        <span className={styles.lastText} title={lastEvent.text}>
          {lastEvent.text}
        </span>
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
