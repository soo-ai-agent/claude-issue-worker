import { type ComponentProps, type JSX } from "react";

/** 누르는 것을 그리는 공용 버튼입니다. type 을 주지 않으면 "button" 이라 폼을 제출하지 않아요. 나머지 속성은 그대로 넘깁니다. */
export function Button({ type = "button", ...props }: ComponentProps<"button">): JSX.Element {
  return <button type={type} {...props} />;
}
