import { useState } from "react";

export interface OpenPaths {
  paths: string[];
  remove: (path: string) => void;
}

export function useOpenPaths(selectedPath: string | null): OpenPaths {
  const [paths, setPaths] = useState<string[]>([]);
  const [previousPath, setPreviousPath] = useState<string | null>(null);

  if (selectedPath !== previousPath) {
    setPreviousPath(selectedPath);
    if (selectedPath !== null && !paths.includes(selectedPath)) {
      setPaths([...paths, selectedPath]);
    }
  }

  function remove(path: string) {
    setPaths((old) => old.filter((opened) => opened !== path));
  }

  return { paths, remove };
}
