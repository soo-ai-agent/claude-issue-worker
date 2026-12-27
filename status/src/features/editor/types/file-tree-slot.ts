import type { RefObject } from "react";

import type { TreeEntry } from "@/types/tree-entry";

export interface FileTreeSlot {
  entries: TreeEntry[];
  selectedPath: string | null;
  onSelect: (path: string) => void;
  markedPaths: Set<string>;
  editedPaths: Set<string>;
  expandAll: boolean;
  currentRef: RefObject<HTMLButtonElement | null>;
}
