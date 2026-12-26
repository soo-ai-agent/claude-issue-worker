import type { TreeEntry } from "@/types/tree-entry";

export interface TreeNode {
  readonly name: string;
  readonly path: string;
  // 파일에는 children 이 없다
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

/**
 * GitHub 의 평평한 파일 목록을 폴더 나무로 바꿉니다. 폴더가 먼저, 같은 종류는 이름 순서입니다.
 *
 * @param entries - git/trees 의 recursive 목록.
 * @param folder - 이 폴더 아래만 남깁니다. 빈 문자열은 저장소 전체입니다.
 * @returns 맨 위 노드들.
 */
export function buildTree(entries: readonly TreeEntry[], folder: string): TreeNode[] {
  const prefix: string = folder === "" ? "" : `${folder.replace(/\/+$/, "")}/`;
  const root: MutableNode[] = [];
  const folders: Map<string, MutableNode[]> = new Map([["", root]]);
  for (const entry of entries) {
    if (!entry.path.startsWith(prefix) || entry.path === prefix) {
      continue;
    }
    const relative: string = entry.path.slice(prefix.length);
    const slash: number = relative.lastIndexOf("/");
    const parent: MutableNode[] | undefined = folders.get(slash === -1 ? "" : relative.slice(0, slash));
    if (parent === undefined) {
      continue;
    }
    const node: MutableNode = { name: relative.slice(slash + 1), path: entry.path };
    if (entry.type === "tree") {
      node.children = [];
      folders.set(relative, node.children);
    }
    parent.push(node);
  }
  return sortNodes(root);
}

const MARKDOWN_PATTERN: RegExp = /\.(md|markdown)$/i;

/** 마크다운으로 그려 보여 줄 파일이면 true 입니다. */
export function isMarkdownPath(path: string): boolean {
  return MARKDOWN_PATTERN.test(path);
}
