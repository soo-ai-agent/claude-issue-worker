import { getFullTimeText, getShortTimeText } from "@/utils/time";

export function MessageTime({ at }: { at: string }) {
  return (
    <time dateTime={at} title={getFullTimeText(at)}>
      {getShortTimeText(at)}
    </time>
  );
}
