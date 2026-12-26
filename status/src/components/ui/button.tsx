import { type ComponentProps, type JSX } from "react";

export function Button({ type = "button", ...props }: ComponentProps<"button">): JSX.Element {
  return <button type={type} {...props} />;
}
