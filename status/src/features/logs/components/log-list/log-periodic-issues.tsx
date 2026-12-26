import type { JSX } from "react";

import list from "./log-list.module.css";

const MAX_PERIODIC_ISSUES: number = 4;

export function LogPeriodicIssues({ numbers }: { numbers: readonly number[] }): JSX.Element {
  if (numbers.length === 0) {
    return <></>;
  }
  const rest: number = numbers.length - MAX_PERIODIC_ISSUES;
  return (
    <span className={list.ink}>
      이슈 <span className="data">{numbers.slice(0, MAX_PERIODIC_ISSUES).map((number: number): string => `#${number}`).join(", ")}</span>
      {rest > 0 ? <> 외 <span className="data">{rest}</span>개</> : null}
    </span>
  );
}
