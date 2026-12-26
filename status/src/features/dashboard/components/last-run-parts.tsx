import type { JSX } from "react";

export function LastRunParts({ parts }: { readonly parts: readonly string[] }): JSX.Element {
  return (
    <>
      {parts.map((part: string, index: number): JSX.Element => <span key={part}>{index === 0 ? null : " · "}<span className="data">{part}</span></span>)}
    </>
  );
}
