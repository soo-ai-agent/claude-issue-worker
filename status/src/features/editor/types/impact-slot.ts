import type { ReactNode } from "react";

export interface ImpactSlot {
  readonly pr: number | null;
  readonly isBorrowed: boolean;
  readonly codeRef: string;
  readonly paths: readonly string[];
  readonly isDirty: boolean;
  readonly knownPaths: ReadonlySet<string>;
  readonly getHref: (path: string) => string;
  readonly emptyAction?: ReactNode;
}
