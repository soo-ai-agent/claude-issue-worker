import type { JSX } from "react";

import type { TimelineDay, TimelineEvent } from "@/features/dashboard/types/timeline-event";
import { clockText } from "@/utils/time";
import styles from "@styles/features/dashboard/components/timeline-list.module.css";

function TimelineRow({ event }: { event: TimelineEvent }): JSX.Element {
  return (
    <li className={styles.row} data-actor={event.actor}>
      <time className={styles.time} dateTime={event.at}>{clockText(event.at)}</time>
      <span className={styles.actor}>{event.actor}</span>
      <a className={styles.text} href={event.url}>{event.text}</a>
      <span className={styles.number}>{event.numberText}</span>
    </li>
  );
}

export function TimelineList({ days }: { days: readonly TimelineDay[] }): JSX.Element {
  if (days.length === 0) {
    return <p>아직 기록이 없어요.</p>;
  }
  return (
    <div className={styles.graph}>
      {days.map((day: TimelineDay) => (
        <section className={styles.day} key={day.day}>
          <h3 className={styles.dayTitle}>{day.day}</h3>
          <ol className={styles.list}>
            {day.events.map((event: TimelineEvent) => (
              <TimelineRow key={`${event.at} ${event.url} ${event.text}`} event={event} />
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
