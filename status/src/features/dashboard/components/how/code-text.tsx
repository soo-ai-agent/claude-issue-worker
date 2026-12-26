import type { JSX } from "react";

export function CodeText({ text }: { readonly text: string }): JSX.Element {
  return (
    <>
      {text.split("`").map((part: string, index: number): JSX.Element | string => {
        const isBetweenBackticks: boolean = index % 2 === 1;
        return isBetweenBackticks ? <code key={index}>{part}</code> : part;
      })}
    </>
  );
}
