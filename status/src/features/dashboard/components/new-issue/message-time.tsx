import type { JSX } from "react";

import { getFullTimeText, getShortTimeText } from "@/utils/time";

export function MessageTime({ at }: { readonly at: string }): JSX.Element {
  return <time dateTime={at} title={getFullTimeText(at)}>{getShortTimeText(at)}</time>;
}
