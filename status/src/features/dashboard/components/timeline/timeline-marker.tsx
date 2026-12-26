import type { JSX } from "react";

import { TimelineMarkerGroup } from "@/features/dashboard/components/timeline/timeline-marker-group";
import type { TimelineEvent } from "@/features/dashboard/types/timeline-event";
import type { TimelineMarkerView } from "@/features/dashboard/types/timeline-marker-view";
import { getClockText } from "@/utils/time";
import styles from "./timeline-list.module.css";

export function TimelineMarker({ marker, laneName }: { readonly marker: TimelineMarkerView; readonly laneName: string }): JSX.Element {
  if (marker.events.length > 1) {
    return <TimelineMarkerGroup marker={marker} laneName={laneName} />;
  }
  const event: TimelineEvent = marker.events[0];
  const text: string = `${getClockText(event.time)} ${event.actor} - ${event.text}`;
  return <a className={styles.marker} data-actor={event.actor} href={event.url} style={{ left: marker.leftPercent }} title={text} aria-label={text} />;
}
