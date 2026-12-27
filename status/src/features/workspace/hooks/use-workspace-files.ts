import { useSearchParams } from "react-router-dom";

import { useGetTree } from "@/features/workspace/hooks/use-get-tree";
import { buildTree, type TreeNode } from "@/features/workspace/utils/file-tree";
import type { Workspace } from "@/types/workspace";

export type WorkspaceFilesView =
  | { status: "pending" }
  | { status: "error"; error: Error }
  | { status: "no-branch" }
  | { status: "no-folder" }
  | {
      status: "success";
      nodes: TreeNode[];
      selectedPath: string | null;
      selectedSize: number | null;
      select: (path: string) => void;
    };

export function useWorkspaceFiles(workspace: Workspace): WorkspaceFilesView {
  const [searchParams, setSearchParams] = useSearchParams();
  const treeQuery = useGetTree(workspace.branch);

  function select(path: string) {
    setSearchParams({ path });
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
  const nodes = buildTree(treeQuery.data, workspace.folder);
  if (nodes.length === 0) {
    return { status: "no-folder" };
  }
  const selectedPath = searchParams.get("path");
  const selected = treeQuery.data.find((entry) => entry.path === selectedPath) ?? null;
  return { status: "success", nodes, selectedPath, selectedSize: selected?.size ?? null, select };
}
