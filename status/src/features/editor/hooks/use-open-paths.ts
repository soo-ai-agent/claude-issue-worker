import { useState } from "react";

/** 이번에 연 파일입니다. 고치는 중인 파일은 여기에 없어도 탭으로 보여요. */
export interface OpenPaths {
  readonly paths: readonly string[];
  readonly remove: (path: string) => void;
}

/** 연 파일을 기억합니다. 링크(보낸 요청, 영향 범위 목록)로 열어도 남아요. */
export function useOpenPaths(selectedPath: string | null): OpenPaths {
  const [paths, setPaths] = useState<readonly string[]>([]);
  // 마지막으로 더해 본 파일. 고른 파일이 이것과 달라지면 더한다
  const [addedPath, setAddedPath] = useState<string | null>(null);

  // 고른 파일이 바뀐 것을 그리는 중에 알아채 바로 더한다(앞의 값을 기억해 두고 견주는 React 의 방식)
  if (selectedPath !== addedPath) {
    setAddedPath(selectedPath);
    if (selectedPath !== null && !paths.includes(selectedPath)) {
      setPaths([...paths, selectedPath]);
    }
  }

  function remove(path: string): void {
    setPaths((old: readonly string[]): readonly string[] => old.filter((opened: string): boolean => opened !== path));
  }

  return { paths: paths, remove: remove };
}
