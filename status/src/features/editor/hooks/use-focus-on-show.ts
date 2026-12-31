import { useEffect, useRef } from "react";

export function useFocusOnShow(isFocusedOnShow: boolean) {
  const elementRef = useRef<HTMLElement>(null);
  const isFocusedOnShowRef = useRef(isFocusedOnShow);
  useEffect(() => {
    if (isFocusedOnShowRef.current) {
      elementRef.current?.focus();
    }
  }, []);
  return elementRef;
}
