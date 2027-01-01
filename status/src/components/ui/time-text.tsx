import type { JSX } from "react";
import { getFullTimeText, getShortTimeText } from "@/utils/time";

export function TimeText({ time, className }: { time: string; className?: string }): JSX.Element {
  return (
    <time className={className} dateTime={time} title={getFullTimeText(time)}>
      {getShortTimeText(time)}
    </time>
  );
}
