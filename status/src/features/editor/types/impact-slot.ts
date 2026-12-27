import type { ReactNode } from "react";

export interface ImpactSlot {
  pr: number | null;
  isBorrowed: boolean;
  codeRef: string;
  paths: string[];
  isDirty: boolean;
  knownPaths: Set<string>;
  getHref: (path: string) => string;
  emptyAction?: ReactNode;
}
