import type { TreeEntry } from "@/types/shared";

export interface TreeNode {
  name: string;
  path: string;
  children?: TreeNode[];
}

export function buildTree(entries: TreeEntry[], folder: string): TreeNode[] {
  // 예: "src/a", "src/a/" -> "src/a/"
  const folderStart = folder === "" ? "" : `${folder.replace(/\/+$/, "")}/`;
  const topNodes: TreeNode[] = [];
  const childrenByFolder = new Map([["", topNodes]]);
  for (const entry of entries) {
    if (!entry.path.startsWith(folderStart) || entry.path === folderStart) {
      continue;
    }
    const pathInFolder = entry.path.slice(folderStart.length);
    const names = pathInFolder.split("/");
    const name = names[names.length - 1];
    const siblings = childrenByFolder.get(names.slice(0, -1).join("/"));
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

function sortNodes(nodes: TreeNode[]): TreeNode[] {
  return nodes.toSorted(compareNodes).map((node) => {
    if (node.children === undefined) {
      return node;
    }
    return { ...node, children: sortNodes(node.children) };
  });
}

function compareNodes(left: TreeNode, right: TreeNode): number {
  const isLeftFolder = left.children !== undefined;
  const isRightFolder = right.children !== undefined;
  if (isLeftFolder !== isRightFolder) {
    return isLeftFolder ? -1 : 1;
  }
  return left.name.localeCompare(right.name);
}

export function isMarkdownPath(path: string): boolean {
  return /\.(md|markdown)$/i.test(path);
}
