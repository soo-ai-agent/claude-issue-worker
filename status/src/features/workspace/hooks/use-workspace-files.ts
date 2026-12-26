import type { UseQueryResult } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";

import { useGetTree } from "@/features/workspace/hooks/use-get-tree";
import { buildTree, type TreeNode } from "@/features/workspace/utils/file-tree";
import type { TreeEntry } from "@/types/tree-entry";
import type { Workspace } from "@/types/workspace";

export type WorkspaceFilesView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  // 브랜치가 아직 없다(첫 요청 전)
  | { readonly status: "no-branch" }
  // 등록한 폴더가 브랜치에 없다
  | { readonly status: "no-folder" }
  | {
    readonly status: "success";
    readonly nodes: readonly TreeNode[];
    // 주소의 path 로 고른 파일. 없으면 null
    readonly selectedPath: string | null;
    // 나무 목록이 알려 준 고른 파일의 크기(바이트). 모르면 null
    readonly selectedSize: number | null;
    readonly select: (path: string) => void;
  };

export function useWorkspaceFiles(workspace: Workspace): WorkspaceFilesView {
  const [searchParams, setSearchParams]: ReturnType<typeof useSearchParams> = useSearchParams();
  const treeQuery: UseQueryResult<readonly TreeEntry[], Error> = useGetTree(workspace.branch);

  function select(path: string): void {
    setSearchParams({ path: path });
  }

  if (treeQuery.isPending) {
    return { status: "pending" };
  }
  if (treeQuery.isLoadingError) {
    return { status: "error", error: treeQuery.error };
  }
  if (treeQuery.data.length === 0) {
    return { status: "no-branch" };
  }
  const nodes: readonly TreeNode[] = buildTree(treeQuery.data, workspace.folder);
  if (nodes.length === 0) {
    return { status: "no-folder" };
  }
  const selectedPath: string | null = searchParams.get("path");
  const selected: TreeEntry | null = treeQuery.data.find((entry: TreeEntry): boolean => entry.path === selectedPath) ?? null;
  return { status: "success", nodes: nodes, selectedPath: selectedPath, selectedSize: selected?.size ?? null, select: select };
}
