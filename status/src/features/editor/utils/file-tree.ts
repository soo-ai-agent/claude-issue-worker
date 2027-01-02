import type { TreeEntry } from "@/types/shared";

export interface TreeNode {
  name: string;
  path: string;
  isFolder: boolean;
  children: TreeNode[];
}

export function buildTree(entries: readonly Pick<TreeEntry, "path" | "type">[], folder: string): TreeNode[] {
  // 예: "src/a", "src/a/" -> "src/a/"
  const folderStart: string = folder === "" ? "" : `${folder.replace(/\/+$/, "")}/`;
  const topNodes: TreeNode[] = [];
  const childrenByFolder: Map<string, TreeNode[]> = new Map([["", topNodes]]);
  for (const entry of entries) {
    if (!entry.path.startsWith(folderStart)) {
      continue;
    }
    const pathInFolder: string = entry.path.slice(folderStart.length);
    const names: string[] = pathInFolder.split("/");
    const name: string = names[names.length - 1];
    const siblings: TreeNode[] | undefined = childrenByFolder.get(names.slice(0, -1).join("/"));
    if (siblings === undefined) {
      continue;
    }
    const node: TreeNode = { name, path: entry.path, isFolder: entry.type === "tree", children: [] };
    siblings.push(node);
    if (node.isFolder) {
      childrenByFolder.set(pathInFolder, node.children);
    }
  }
  return sortNodes(topNodes);
}

function sortNodes(nodes: readonly TreeNode[]): TreeNode[] {
  return nodes.toSorted(compareNodes).map((node: TreeNode): TreeNode => ({ ...node, children: sortNodes(node.children) }));
}

function compareNodes(left: TreeNode, right: TreeNode): number {
  if (left.isFolder !== right.isFolder) {
    return left.isFolder ? -1 : 1;
  }
  return left.name.localeCompare(right.name);
}
