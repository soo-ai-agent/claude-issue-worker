import type { UseQueryResult } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";

import { useGetTree } from "@/features/workspace/hooks/use-get-tree";
import { buildTree, type TreeNode } from "@/features/workspace/utils/file-tree";
import type { TreeEntry } from "@/types/tree-entry";
import type { Workspace } from "@/types/workspace";

export type WorkspaceFilesView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | { readonly status: "no-branch" }
  | { readonly status: "no-folder" }
  | {
    readonly status: "success";
    readonly nodes: readonly TreeNode[];
    readonly selectedPath: string | null;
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
