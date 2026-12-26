import { type JSX, useId } from "react";

import { Button } from "@/components/ui/button";
import type { TimelineEvent } from "@/features/dashboard/types/timeline-event";
import type { TimelineMarkerView } from "@/features/dashboard/types/timeline-marker-view";
import { clockText } from "@/utils/time";
import styles from "./timeline-list.module.css";

/** 겹치는 기록 여럿을 수가 적힌 점 하나로 그리고, 누르면 그 기록을 목록으로 띄웁니다. */
export function TimelineMarkerGroup({ marker, laneName }: { readonly marker: TimelineMarkerView; readonly laneName: string }): JSX.Element {
  const popoverId: string = useId();
  const summary: string = `${clockText(marker.events[0].at)}부터 기록 ${marker.events.length}개`;
  return (
    <>
      <Button className={styles.group} style={{ left: marker.left }} title={summary} aria-label={`${summary} 보기`} popoverTarget={popoverId}>
        {marker.events.length}
      </Button>
      {/* ponytail: 점 옆에 붙이지 않고 화면 가운데에 띄운다. 브라우저 기본 popover 라 Esc 와 바깥 누르기로 닫힌다 */}
      <div id={popoverId} className={styles.popover} popover="auto" aria-label={`${laneName} ${summary}`}>
        <div className={styles.popoverHead}>
          <strong><span className="data">{laneName}</span> 기록 <span className="data">{marker.events.length}</span>개</strong>
          <Button popoverTarget={popoverId} popoverTargetAction="hide">닫기</Button>
        </div>
        <ul className={styles.popoverList}>
          {marker.events.map((event: TimelineEvent): JSX.Element => (
            <li key={`${event.at} ${event.url} ${event.text}`}>
              <a className={styles.popoverItem} href={event.url}>
                <span className={styles.legendDot} data-actor={event.actor} aria-hidden="true" />
                <span className={styles.popoverTime}>{clockText(event.at)}</span>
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
