import { type RefObject, useCallback, useEffect, useRef } from "react";

type Select = (path: string) => void;

export function useStableSelect(select: Select): Select {
  const selectRef: RefObject<Select> = useRef<Select>(select);
  useEffect((): void => {
    selectRef.current = select;
  });
  return useCallback((path: string): void => selectRef.current(path), []);
}
