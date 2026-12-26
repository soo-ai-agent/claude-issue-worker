import type { JSX } from "react";

/** 문구 안의 `…` 를 코드 글꼴로 보여 줍니다. */
export function CodeText({ text }: { readonly text: string }): JSX.Element {
  // 조각에는 id 가 없고 문구가 고정이라 순서가 바뀌지 않는다. 그래서 자리를 key 로 쓴다. 홀수째 조각이 ` 안의 글이다
  return <>{text.split("`").map((part: string, index: number): JSX.Element | string => (index % 2 === 1 ? <code key={index}>{part}</code> : part))}</>;
}
