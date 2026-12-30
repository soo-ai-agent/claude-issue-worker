import { getFullTimeText, getShortTimeText } from "@/utils/time";

export function TimeText({ time, className }: { time: string; className?: string }) {
  return (
    <time className={className} dateTime={time} title={getFullTimeText(time)}>
      {getShortTimeText(time)}
    </time>
  );
}
