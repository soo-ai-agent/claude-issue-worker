import type { JSX } from "react";

import { FileTreeView, type FileTreeViewProps } from "@/features/workspace/components/file-tree-view";
import { useEntryTree } from "@/features/workspace/hooks/use-entry-tree";
import type { TreeNode } from "@/features/workspace/utils/file-tree";
import type { TreeEntry } from "@/types/tree-entry";

interface EntryTreeProps extends Omit<FileTreeViewProps, "nodes"> {
  // 저장소 전체의 평평한 파일 목록
  readonly entries: readonly TreeEntry[];
}

/** 저장소 전체의 파일 목록을 폴더 나무로 그립니다. */
export function EntryTree({entries, ...rest}: EntryTreeProps): JSX.Element {
  const nodes: readonly TreeNode[] = useEntryTree(entries);
  return <FileTreeView nodes={nodes} {...rest} />;
}
