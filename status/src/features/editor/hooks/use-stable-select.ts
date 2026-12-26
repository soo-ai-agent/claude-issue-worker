import { type RefObject, useCallback, useEffect, useRef } from "react";

type Select = (path: string) => void;

/** 늘 같은 함수를 돌려주고, 부르면 가장 최근에 받은 select 를 부릅니다. 다시 그리지 않는 파일 나무(memo)에 넘기려고 써요. */
export function useStableSelect(select: Select): Select {
  const selectRef: RefObject<Select> = useRef<Select>(select);
  // 그리는 중에는 ref 를 바꾸지 않는다. 그린 뒤에 가장 최근 것으로 맞춘다
  useEffect((): void => {
    selectRef.current = select;
  });
  return useCallback((path: string): void => selectRef.current(path), []);
}
