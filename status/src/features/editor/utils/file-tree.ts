import type { TreeEntry } from "@/types/tree-entry";

export interface TreeNode {
  name: string;
  path: string;
  children?: TreeNode[];
}

export function buildTree(entries: readonly TreeEntry[], folder: string): TreeNode[] {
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
    if (entry.type === "tree") {
      const children: TreeNode[] = [];
      childrenByFolder.set(pathInFolder, children);
      siblings.push({ name, path: entry.path, children });
    } else {
      siblings.push({ name, path: entry.path });
    }
  }
  return sortNodes(topNodes);
}

function sortNodes(nodes: readonly TreeNode[]): TreeNode[] {
  return nodes.toSorted(compareNodes).map((node: TreeNode): TreeNode => {
    if (node.children === undefined) {
      return node;
    }
    return { ...node, children: sortNodes(node.children) };
  });
}

function compareNodes(left: TreeNode, right: TreeNode): number {
  const isLeftFolder: boolean = left.children !== undefined;
  const isRightFolder: boolean = right.children !== undefined;
  if (isLeftFolder !== isRightFolder) {
    return isLeftFolder ? -1 : 1;
  }
  return left.name.localeCompare(right.name);
}
