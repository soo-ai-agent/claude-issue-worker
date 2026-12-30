import { useMemo } from "react";

import {
  FileTreeView,
  type FileTreeViewProps,
} from "@/features/workspace/components/file-tree-view";
import { buildTree } from "@/features/workspace/utils/file-tree";
import type { TreeEntry } from "@/types/shared";

interface EntryTreeProps extends Omit<FileTreeViewProps, "nodes"> {
  entries: TreeEntry[];
}

export function EntryTree({ entries, ...rest }: EntryTreeProps) {
  const nodes = useMemo(() => buildTree(entries, ""), [entries]);
  return <FileTreeView nodes={nodes} {...rest} />;
}
