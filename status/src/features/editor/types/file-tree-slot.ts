import type { RefObject } from "react";

import type { TreeEntry } from "@/types/tree-entry";

export interface FileTreeSlot {
  readonly entries: readonly TreeEntry[];
  readonly selectedPath: string | null;
  readonly onSelect: (path: string) => void;
  readonly markedPaths: ReadonlySet<string>;
  readonly editedPaths: ReadonlySet<string>;
  readonly expandAll: boolean;
  readonly currentRef: RefObject<HTMLButtonElement | null>;
}
