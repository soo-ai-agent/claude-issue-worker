import type { JSX } from "react";

export function CodeText({ text }: { readonly text: string }): JSX.Element {
  return <>{text.split("`").map((part: string, index: number): JSX.Element | string => (index % 2 === 1 ? <code key={index}>{part}</code> : part))}</>;
}
