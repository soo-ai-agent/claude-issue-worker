import { useMemo } from "react";

import { buildTree, type TreeNode } from "@/features/workspace/utils/file-tree";
import type { TreeEntry } from "@/types/tree-entry";

/** 파일 목록을 폴더 나무로 바꿉니다. 다시 그리지 않는 나무 컴포넌트(memo)에 넘기는 값이라 목록이 바뀔 때만 새로 만들어요. */
export function useEntryTree(entries: readonly TreeEntry[]): readonly TreeNode[] {
  return useMemo((): readonly TreeNode[] => buildTree(entries, ""), [entries]);
}
