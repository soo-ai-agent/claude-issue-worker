import type { JSX } from "react";

import { fullTimeText, shortTimeText } from "@/utils/time";

export function MessageTime({ at }: { readonly at: string }): JSX.Element {
  return <time dateTime={at} title={fullTimeText(at)}>{shortTimeText(at)}</time>;
}
