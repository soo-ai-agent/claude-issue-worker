import { useCallback, useEffect, useRef } from "react";

type Select = (path: string) => void;

export function useStableSelect(select: Select): Select {
  const selectRef = useRef<Select>(select);
  useEffect(() => {
    selectRef.current = select;
  });
  return useCallback((path) => selectRef.current(path), []);
}
