import { type JSX, useId } from "react";

import { Button } from "@/components/ui/button";
import type { TimelineEvent } from "@/features/dashboard/types/timeline-event";
import type { TimelineMarkerView } from "@/features/dashboard/types/timeline-marker-view";
import { getClockText } from "@/utils/time";
import styles from "./timeline-list.module.css";

export function TimelineMarkerGroup({ marker, laneName }: { readonly marker: TimelineMarkerView; readonly laneName: string }): JSX.Element {
  const popoverId: string = useId();
  const summary: string = `${getClockText(marker.events[0].time)}부터 기록 ${marker.events.length}개`;
  return (
    <>
      <Button className={styles.group} style={{ left: marker.leftPercent }} title={summary} aria-label={`${summary} 보기`} popoverTarget={popoverId}>
        {marker.events.length}
      </Button>
      <div id={popoverId} className={styles.popover} popover="auto" aria-label={`${laneName} ${summary}`}>
        <div className={styles.popoverHead}>
          <strong><span className="data">{laneName}</span> 기록 <span className="data">{marker.events.length}</span>개</strong>
          <Button popoverTarget={popoverId} popoverTargetAction="hide">닫기</Button>
        </div>
        <ul className={styles.popoverList}>
          {marker.events.map((event: TimelineEvent): JSX.Element => (
            <li key={`${event.time} ${event.url} ${event.text}`}>
              <a className={styles.popoverItem} href={event.url}>
                <span className={styles.legendDot} data-actor={event.actor} aria-hidden="true" />
                <span className={styles.popoverTime}>{getClockText(event.time)}</span>
                <span className={styles.popoverActor}>{event.actor}</span>
                <span className={styles.popoverText}>{event.text}</span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
