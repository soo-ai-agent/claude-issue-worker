// 타임라인 기록의 글 목록. 한 줄에 누가 언제 무슨 일을 했는지 적고, 누르면 GitHub 의 그 기록으로 간다
import styles from "@/features/dashboard/components/timeline/timeline-list.module.css";
import type { TimelineEvent } from "@/features/dashboard/types";
import { getEventKey } from "@/features/dashboard/utils/timeline-events";
import { getClockText } from "@/utils/time";

export function TimelineEventList({ events }: { events: TimelineEvent[] }) {
  return (
    <ul className={styles.eventList}>
      {events.map((event) => (
        <li key={getEventKey(event)}>
          <a className={styles.eventItem} href={event.url}>
            <span className={styles.legendDot} data-actor={event.actor} aria-hidden="true" />
            <span className={styles.eventTime}>{getClockText(event.time)}</span>
            <span className={styles.eventActor}>{event.actor}</span>
            <span className={styles.eventText}>{event.text}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
