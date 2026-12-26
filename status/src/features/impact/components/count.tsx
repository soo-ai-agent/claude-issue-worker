import type { JSX } from "react";

/** 데이터 색으로 그리는 숫자입니다. */
export function Count({value}: { value: number }): JSX.Element {
  return <span className="data">{value}</span>;
}
