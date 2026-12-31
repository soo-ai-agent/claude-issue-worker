import { useId, type JSX } from "react";
import { Link, useParams } from "react-router";

import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { getIssuePath } from "@/config/paths";
import { TimelineEventList } from "@/features/dashboard/components/timeline/timeline-event-list";
import styles from "@/features/dashboard/components/timeline/timeline-list.module.css";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { Progress } from "@/features/dashboard/types/progress";
import type { StageState } from "@/features/dashboard/types/stage-state";
import type { TimelineEvent } from "@/features/dashboard/types/timeline-event";
import type { TimelineLane } from "@/features/dashboard/types/timeline-lane";
import { STAGE_TEXT } from "@/features/dashboard/utils/stage";
import { getStageTone } from "@/features/dashboard/utils/status-tone";
import { type TimeAxis, getAxisPercent, getLaneName, groupNearEvents } from "@/features/dashboard/utils/timeline-chart";
import { getEventKey } from "@/features/dashboard/utils/timeline-events";
import { getClockText } from "@/utils/time";
import baseStyles from "@/components/ui/base.module.css";

interface TimelineLaneRowProps {
  lane: TimelineLane;
  axis: TimeAxis;
  now: number;
  minMarkerGapMs: number;
}

export function TimelineLaneRow({ lane, axis, now, minMarkerGapMs }: TimelineLaneRowProps): JSX.Element {
  const state: StageState | undefined = lane.card?.state;
  const firstEvent: TimelineEvent = lane.events[0];
  const lastEvent: TimelineEvent = lane.events[lane.events.length - 1];
  const endTime: number = state?.progress === Progress.RUNNING ? now : Date.parse(lastEvent.time);
  const barLeft: string = getAxisPercent(axis, Date.parse(firstEvent.time));
  const barRight: string = getAxisPercent(axis, endTime);

  return (
    <div className={styles.lane}>
      <LaneLabel lane={lane} />
      <div className={styles.track}>
        <span className={styles.now} style={{ left: getAxisPercent(axis, now) }} aria-hidden="true" />
        <span className={styles.bar} data-tone={state === undefined ? undefined : getStageTone(state)} style={{ left: barLeft, width: `calc(${barRight} - ${barLeft})` }} />
        {groupNearEvents(lane.events, minMarkerGapMs).map((events: TimelineEvent[]): JSX.Element => {
          const left: string = getAxisPercent(axis, Date.parse(events[0].time));
          return events.length === 1 ? (
            <EventMarker key={getEventKey(events[0])} event={events[0]} left={left} />
          ) : (
            <EventGroupMarker key={getEventKey(events[0])} events={events} left={left} laneName={getLaneName(lane)} />
          );
        })}
      </div>
    </div>
  );
}

function LaneLabel({ lane }: { lane: TimelineLane }): JSX.Element {
  const openIssueNumber: string | undefined = useParams().issueNumber;
  const name: JSX.Element = <span className={styles.key}>{getLaneName(lane)}</span>;
  if (lane.card === null) {
    const lastEvent: TimelineEvent = lane.events[lane.events.length - 1];
    return (
      <span className={styles.label}>
        {name}
        <span className={styles.lastText} title={lastEvent.text}>
          {lastEvent.text}
        </span>
      </span>
    );
  }
  const { issue, state }: IssueCard = lane.card;
  const title: JSX.Element = <span className={styles.title}>{issue.title}</span>;
  if (String(issue.number) === openIssueNumber) {
    return (
      <span className={styles.label}>
        {name}
        {title}
      </span>
    );
  }
  return (
    <span className={styles.label}>
      <Link className={styles.issueLink} to={getIssuePath(issue.number, "overview")} aria-label={`이슈 ${getLaneName(lane)} ${issue.title} 열기`}>
        {name}
        {title}
      </Link>
      <StatusBadge tone={getStageTone(state)} label={STAGE_TEXT[state.stage]} />
    </span>
  );
}

function EventMarker({ event, left }: { event: TimelineEvent; left: string }): JSX.Element {
  const text: string = `${getClockText(event.time)} ${event.actor} - ${event.text}`;
  return <a className={styles.marker} data-actor={event.actor} href={event.url} style={{ left }} title={text} aria-label={text} />;
}

interface EventGroupMarkerProps {
  events: TimelineEvent[];
  left: string;
  laneName: string;
}

function EventGroupMarker({ events, left, laneName }: EventGroupMarkerProps): JSX.Element {
  const popoverId: string = useId();
  const summary: string = `${getClockText(events[0].time)}부터 기록 ${events.length}개`;
  return (
    <>
      <Button className={styles.group} style={{ left }} title={summary} aria-label={`${summary} 보기`} popoverTarget={popoverId}>
        {events.length}
      </Button>
      <div id={popoverId} className={styles.popover} popover="auto" aria-label={`${laneName} ${summary}`}>
        <div className={styles.popoverHead}>
          <strong>
            <span className={baseStyles.data}>{laneName}</span> 기록 <span className={baseStyles.data}>{events.length}</span>개
          </strong>
          <Button popoverTarget={popoverId} popoverTargetAction="hide">
            닫기
          </Button>
        </div>
        <TimelineEventList events={events} />
      </div>
    </>
  );
}
