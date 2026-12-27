import { type RefObject, useEffect, useRef } from "react";

export type FormFocus = "field" | "up" | "down";

export interface CodeRequestFocusRefs {
  readonly noticeRef: RefObject<HTMLParagraphElement | null>;
  readonly fieldRef: RefObject<HTMLTextAreaElement | null>;
  readonly upRef: RefObject<HTMLButtonElement | null>;
  readonly downRef: RefObject<HTMLButtonElement | null>;
}

function findGrowButton(focus: FormFocus, upButton: HTMLButtonElement | null, downButton: HTMLButtonElement | null): HTMLButtonElement | null {
  if (focus === "up") {
    return upButton;
  }
  return focus === "down" ? downButton : null;
}

export function useCodeRequestFocus(focus: FormFocus, isSent: boolean): CodeRequestFocusRefs {
  const noticeRef = useRef<HTMLParagraphElement>(null);
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const upRef = useRef<HTMLButtonElement>(null);
  const downRef = useRef<HTMLButtonElement>(null);

  // focus 만 바뀌었을 때 포커스를 옮기지 않으려고 가장 최근 값을 ref 로 읽는다
  const focusRef = useRef<FormFocus>(focus);
  useEffect(() => {
    focusRef.current = focus;
  });
  useEffect(() => {
    const growButton = findGrowButton(focusRef.current, upRef.current, downRef.current);
    if (noticeRef.current !== null) {
      noticeRef.current.focus();
    } else if (growButton === null || growButton.disabled) {
      fieldRef.current?.focus();
    } else {
      growButton.focus();
    }
  }, [isSent]);

  return { noticeRef: noticeRef, fieldRef: fieldRef, upRef: upRef, downRef: downRef };
}
