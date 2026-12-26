import type { JSX } from "react";

import list from "./log-list.module.css";

// 주기 점검 줄에 이 수까지만 이슈 번호를 적고 나머지는 「외 n개」로 줄여요
const MAX_PERIODIC_ISSUES: number = 4;

/** 주기 점검은 이슈 여럿을 다뤄요. 「이슈 #13, #15」 처럼 번호만 적어요. 번호가 없으면 그리지 않아요. 줄표를 그리면 빠진 데이터처럼 보여요. */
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
