import type { JSX } from "react";

/** 「마지막 조치 — 까닭」처럼 줄표로 이은 값은 앞을 값으로, 뒤를 흐린 까닭으로 나눠요. */
export function LogFactValue({ value }: { value: string }): JSX.Element {
  const index: number = value.indexOf(" — ");
  if (index === -1) {
    return <>{value}</>;
  }
  return <>{value.slice(0, index)} <span className="data-muted">{value.slice(index + 3)}</span></>;
}
