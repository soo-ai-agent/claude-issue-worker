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
    .sort((left: MutableNode, right: MutableNode): number => {
      const folderFirst: number = Number(right.children !== undefined) - Number(left.children !== undefined);
      return folderFirst !== 0 ? folderFirst : left.name.localeCompare(right.name);
    })
    .map((node: MutableNode): TreeNode => (
      node.children === undefined ? node : { ...node, children: sortNodes(node.children) }
    ));
}

export function buildTree(entries: readonly TreeEntry[], folder: string): TreeNode[] {
  const prefix: string = folder === "" ? "" : `${folder.replace(/\/+$/, "")}/`;
  const root: MutableNode[] = [];
  const folders: Map<string, MutableNode[]> = new Map([["", root]]);
  for (const entry of entries) {
    if (!entry.path.startsWith(prefix) || entry.path === prefix) {
      continue;
    }
    const relative: string = entry.path.slice(prefix.length);
    const slashIndex: number = relative.lastIndexOf("/");
    const parent: MutableNode[] | undefined = folders.get(slashIndex === -1 ? "" : relative.slice(0, slashIndex));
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

const MARKDOWN_PATTERN: RegExp = /\.(md|markdown)$/i;

export function isMarkdownPath(path: string): boolean {
  return MARKDOWN_PATTERN.test(path);
}
