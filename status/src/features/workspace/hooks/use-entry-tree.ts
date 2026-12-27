import { useMemo } from "react";

import { buildTree, type TreeNode } from "@/features/workspace/utils/file-tree";
import type { TreeEntry } from "@/types/tree-entry";

export function useEntryTree(entries: TreeEntry[]): TreeNode[] {
  return useMemo(() => buildTree(entries, ""), [entries]);
}
