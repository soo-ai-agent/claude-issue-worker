// 타임라인 표의 한 줄. 왼쪽에 이슈 이름, 오른쪽에 일한 동안을 나타내는 막대와 기록의 점을 그린다
import { useId } from "react";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { getIssuePath } from "@/config/paths";
import styles from "@/features/dashboard/components/timeline/timeline-list.module.css";
import { Progress, type TimelineEvent, type TimelineLane } from "@/features/dashboard/types";
import { STAGE_TEXT } from "@/features/dashboard/utils/stage";
import { getStageTone } from "@/features/dashboard/utils/status-tone";
import {
  type TimeAxis,
  getAxisPercent,
  getLaneName,
  groupNearEvents,
} from "@/features/dashboard/utils/timeline-chart";
import { getClockText } from "@/utils/time";

interface TimelineLaneRowProps {
  lane: TimelineLane;
  axis: TimeAxis;
  now: number;
  minMarkerGapMs: number;
}

export function TimelineLaneRow({ lane, axis, now, minMarkerGapMs }: TimelineLaneRowProps) {
  const state = lane.card?.state;
  const firstEvent = lane.events[0];
  const lastEvent = lane.events[lane.events.length - 1];
  // 지금 도는 이슈의 막대는 마지막 기록이 아니라 지금까지 이어진다
  const endTime = state?.progress === Progress.RUNNING ? now : Date.parse(lastEvent.time);
  const barLeft = getAxisPercent(axis, Date.parse(firstEvent.time));
  const barRight = getAxisPercent(axis, endTime);

  return (
    <div className={styles.lane}>
      <LaneLabel lane={lane} />
      <div className={styles.track}>
        <span
          className={styles.now}
          style={{ left: getAxisPercent(axis, now) }}
          aria-hidden="true"
        />
        <span
          className={styles.bar}
          data-tone={state === undefined ? undefined : getStageTone(state)}
          style={{ left: barLeft, width: `calc(${barRight} - ${barLeft})` }}
        />
        {groupNearEvents(lane.events, minMarkerGapMs).map((events) => {
          const left = getAxisPercent(axis, Date.parse(events[0].time));
          return events.length === 1 ? (
            <EventMarker key={getEventKey(events[0])} event={events[0]} left={left} />
          ) : (
            <EventGroupMarker
              key={getEventKey(events[0])}
              events={events}
              left={left}
              laneName={getLaneName(lane)}
            />
          );
        })}
      </div>
    </div>
  );
}

function getEventKey(event: TimelineEvent): string {
  return `${event.time} ${event.url} ${event.text}`;
}

// 이슈의 줄은 번호와 제목을 누르면 대시보드의 그 이슈 화면으로 간다
function LaneLabel({ lane }: { lane: TimelineLane }) {
  const name = <span className={styles.key}>{getLaneName(lane)}</span>;
  if (lane.card === null) {
    const lastEvent = lane.events[lane.events.length - 1];
    return (
      <span className={styles.label}>
        {name}
        <span className={styles.lastText} title={lastEvent.text}>
          {lastEvent.text}
        </span>
      </span>
    );
  }
  const { issue, state } = lane.card;
  return (
    <span className={styles.label}>
      <Link
        className={styles.issueLink}
        to={getIssuePath(issue.number, "overview")}
        aria-label={`이슈 ${getLaneName(lane)} ${issue.title} 열기`}
      >
        {name}
        <span className={styles.title}>{issue.title}</span>
      </Link>
      <StatusBadge tone={getStageTone(state)} label={STAGE_TEXT[state.stage]} />
    </span>
  );
}

// 기록 하나의 점. 누르면 GitHub 의 그 기록으로 간다
function EventMarker({ event, left }: { event: TimelineEvent; left: string }) {
  const text = `${getClockText(event.time)} ${event.actor} - ${event.text}`;
  return (
    <a
      className={styles.marker}
      data-actor={event.actor}
      href={event.url}
      style={{ left }}
      title={text}
      aria-label={text}
    />
  );
}

interface EventGroupMarkerProps {
  events: TimelineEvent[];
  left: string;
  laneName: string;
}

// 가까이 붙은 기록 여러 개의 점. 수를 적어 두고, 누르면 목록이 펼쳐진다
function EventGroupMarker({ events, left, laneName }: EventGroupMarkerProps) {
  const popoverId = useId();
  const summary = `${getClockText(events[0].time)}부터 기록 ${events.length}개`;
  return (
    <>
      <Button
        className={styles.group}
        style={{ left }}
        title={summary}
        aria-label={`${summary} 보기`}
        popoverTarget={popoverId}
      >
        {events.length}
      </Button>
      <div
        id={popoverId}
        className={styles.popover}
        popover="auto"
        aria-label={`${laneName} ${summary}`}
      >
        <div className={styles.popoverHead}>
          <strong>
            <span className="data">{laneName}</span> 기록{" "}
            <span className="data">{events.length}</span>개
          </strong>
          <Button popoverTarget={popoverId} popoverTargetAction="hide">
            닫기
          </Button>
        </div>
        <ul className={styles.popoverList}>
          {events.map((event) => (
            <li key={getEventKey(event)}>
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
