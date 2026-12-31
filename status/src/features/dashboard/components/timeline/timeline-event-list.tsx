import type { JSX } from "react";
import styles from "@/features/dashboard/components/timeline/timeline-list.module.css";
import type { TimelineEvent } from "@/features/dashboard/types/timeline-event";
import { getEventKey } from "@/features/dashboard/utils/timeline-events";
import { getClockText } from "@/utils/time";

export function TimelineEventList({ events }: { events: TimelineEvent[] }): JSX.Element {
  return (
    <ul className={styles.eventList}>
      {events.map(
        (event: TimelineEvent): JSX.Element => (
          <li key={getEventKey(event)}>
            <a className={styles.eventItem} href={event.url}>
              <span className={styles.legendDot} data-actor={event.actor} aria-hidden="true" />
              <span className={styles.eventTime}>{getClockText(event.time)}</span>
              <span className={styles.eventActor}>{event.actor}</span>
              <span className={styles.eventText}>{event.text}</span>
            </a>
          </li>
        ),
      )}
    </ul>
  );
}
