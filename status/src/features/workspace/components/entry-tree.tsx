import { FileTreeView, type FileTreeViewProps } from "@/features/workspace/components/file-tree-view";
import { useEntryTree } from "@/features/workspace/hooks/use-entry-tree";
import type { TreeEntry } from "@/types/tree-entry";

interface EntryTreeProps extends Omit<FileTreeViewProps, "nodes"> {
  readonly entries: readonly TreeEntry[];
}

export function EntryTree({entries, ...rest}: EntryTreeProps) {
  const nodes = useEntryTree(entries);
  return <FileTreeView nodes={nodes} {...rest} />;
}
