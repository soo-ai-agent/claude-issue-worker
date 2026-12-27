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

// 저장소의 파일 목록을 받아 폴더 모양으로 바꿔 보여 준다
export function EntryTree({ entries, ...rest }: EntryTreeProps) {
  const nodes = useMemo(() => buildTree(entries, ""), [entries]);
  return <FileTreeView nodes={nodes} {...rest} />;
}
