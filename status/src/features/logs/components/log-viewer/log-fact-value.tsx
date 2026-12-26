import type { JSX } from "react";

export function LogFactValue({ value }: { value: string }): JSX.Element {
  const index: number = value.indexOf(" — ");
  if (index === -1) {
    return <>{value}</>;
  }
  return <>{value.slice(0, index)} <span className="data-muted">{value.slice(index + 3)}</span></>;
}
