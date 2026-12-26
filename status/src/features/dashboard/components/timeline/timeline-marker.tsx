import type { JSX } from "react";

import { TimelineMarkerGroup } from "@/features/dashboard/components/timeline/timeline-marker-group";
import type { TimelineEvent } from "@/features/dashboard/types/timeline-event";
import type { TimelineMarkerView } from "@/features/dashboard/types/timeline-marker-view";
import { clockText } from "@/utils/time";
import styles from "./timeline-list.module.css";

/** 타임라인의 점 하나입니다. 기록이 하나면 그 기록으로 가는 링크, 여럿이면 목록을 여는 버튼이에요. */
export function TimelineMarker({ marker, laneName }: { readonly marker: TimelineMarkerView; readonly laneName: string }): JSX.Element {
  if (marker.events.length > 1) {
    return <TimelineMarkerGroup marker={marker} laneName={laneName} />;
  }
  const event: TimelineEvent = marker.events[0];
  const text: string = `${clockText(event.at)} ${event.actor} - ${event.text}`;
  return <a className={styles.marker} data-actor={event.actor} href={event.url} style={{ left: marker.left }} title={text} aria-label={text} />;
}
