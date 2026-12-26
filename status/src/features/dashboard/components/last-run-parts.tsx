import type { JSX } from "react";

/** 마지막 Claude 실행의 값들(역할, 대상, 결과, 시각)을 데이터 색으로 그리고 · 로 잇습니다. */
export function LastRunParts({ parts }: { readonly parts: readonly string[] }): JSX.Element {
  return (
    <>
      {parts.map((part: string, index: number): JSX.Element => <span key={part}>{index === 0 ? null : " · "}<span className="data">{part}</span></span>)}
    </>
  );
}
