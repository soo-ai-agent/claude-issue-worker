import type { TreeEntry } from "@/types/tree-entry";

export interface TreeNode {
  readonly name: string;
  readonly path: string;
  readonly children?: readonly TreeNode[];
}

interface MutableNode {
  name: string;
  path: string;
  children?: MutableNode[];
}

function sortNodes(nodes: MutableNode[]): TreeNode[] {
  return nodes
    .sort((left, right) => {
      const folderFirst = Number(right.children !== undefined) - Number(left.children !== undefined);
      return folderFirst !== 0 ? folderFirst : left.name.localeCompare(right.name);
    })
    .map((node): TreeNode => (
      node.children === undefined ? node : { ...node, children: sortNodes(node.children) }
    ));
}

export function buildTree(entries: readonly TreeEntry[], folder: string): TreeNode[] {
  const prefix = folder === "" ? "" : `${folder.replace(/\/+$/, "")}/`;
  const root: MutableNode[] = [];
  const folders = new Map<string, MutableNode[]>([["", root]]);
  for (const entry of entries) {
    if (!entry.path.startsWith(prefix) || entry.path === prefix) {
      continue;
    }
    const relative = entry.path.slice(prefix.length);
    const slashIndex = relative.lastIndexOf("/");
    const parent = folders.get(slashIndex === -1 ? "" : relative.slice(0, slashIndex));
    if (parent === undefined) {
      continue;
    }
    const node: MutableNode = { name: relative.slice(slashIndex + 1), path: entry.path };
    if (entry.type === "tree") {
      node.children = [];
      folders.set(relative, node.children);
    }
    parent.push(node);
  }
  return sortNodes(root);
}

const MARKDOWN_PATTERN = /\.(md|markdown)$/i;

export function isMarkdownPath(path: string): boolean {
  return MARKDOWN_PATTERN.test(path);
}
