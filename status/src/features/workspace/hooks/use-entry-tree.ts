import { useMemo } from "react";

import { buildTree, type TreeNode } from "@/features/workspace/utils/file-tree";
import type { TreeEntry } from "@/types/tree-entry";

export function useEntryTree(entries: readonly TreeEntry[]): readonly TreeNode[] {
  return useMemo((): readonly TreeNode[] => buildTree(entries, ""), [entries]);
}
