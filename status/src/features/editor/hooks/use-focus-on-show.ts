import { useEffect, useRef, type RefObject } from "react";

export function useFocusOnShow(isFocusedOnShow: boolean): RefObject<HTMLElement | null> {
  const elementRef: RefObject<HTMLElement | null> = useRef<HTMLElement>(null);
  const isFocusedOnShowRef: RefObject<boolean> = useRef(isFocusedOnShow);
  useEffect((): void => {
    if (isFocusedOnShowRef.current) {
      elementRef.current?.focus();
    }
  }, []);
  return elementRef;
}
