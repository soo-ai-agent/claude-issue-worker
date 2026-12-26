import type { JSX } from "react";

export function Count({value}: { value: number }): JSX.Element {
  return <span className="data">{value}</span>;
}
