import type { JSX } from "react";

import { TimelineLaneLabel } from "@/features/dashboard/components/timeline/timeline-lane-label";
import { TimelineMarker } from "@/features/dashboard/components/timeline/timeline-marker";
import type { TimelineLaneView } from "@/features/dashboard/types/timeline-lane-view";
import type { TimelineMarkerView } from "@/features/dashboard/types/timeline-marker-view";
import { toneOfStage } from "@/features/dashboard/utils/status-tone";
import { laneKeyText } from "@/features/dashboard/utils/timeline-chart";
import styles from "./timeline-list.module.css";

export function TimelineLaneRow({ view, nowLeft }: { readonly view: TimelineLaneView; readonly nowLeft: string }): JSX.Element {
  return (
    <div className={styles.lane}>
      <TimelineLaneLabel lane={view.lane} />
      <div className={styles.track}>
        <span className={styles.now} style={{ left: nowLeft }} aria-hidden="true" />
        <span className={styles.bar} data-tone={view.lane.card === null ? null : toneOfStage(view.lane.card.state)} style={{ left: view.barLeft, width: view.barWidth }} />
        {view.markers.map((marker: TimelineMarkerView): JSX.Element => (
          <TimelineMarker key={`${marker.events[0].at} ${marker.events[0].url} ${marker.events[0].text}`} marker={marker} laneName={laneKeyText(view.lane)} />
        ))}
      </div>
    </div>
  );
}
