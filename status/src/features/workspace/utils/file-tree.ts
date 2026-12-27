import type { TreeEntry } from "@/types/shared";

export interface TreeNode {
  name: string;
  path: string;
  // 폴더에만 있다
  children?: TreeNode[];
}

// 한 줄로 늘어선 파일 목록을 폴더 모양으로 쌓는다. folder 를 적으면 그 폴더 안의 것만 남긴다
export function buildTree(entries: TreeEntry[], folder: string): TreeNode[] {
  // 폴더 끝에 / 를 적었든 안 적었든 하나만 남긴다. 예: "src/a", "src/a/" -> "src/a/"
  const folderStart = folder === "" ? "" : `${folder.replace(/\/+$/, "")}/`;
  const topNodes: TreeNode[] = [];
  // 폴더 경로 -> 그 폴더 바로 안에 있는 것들
  const childrenByFolder = new Map([["", topNodes]]);
  for (const entry of entries) {
    if (!entry.path.startsWith(folderStart) || entry.path === folderStart) {
      continue;
    }
    // "src/a/x.ts" -> 든 폴더 "src/a", 이름 "x.ts"
    const pathInFolder = entry.path.slice(folderStart.length);
    const names = pathInFolder.split("/");
    const name = names[names.length - 1];
    const siblings = childrenByFolder.get(names.slice(0, -1).join("/"));
    // 든 폴더가 목록에 없으면 놓을 자리가 없다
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

// 폴더를 먼저, 그다음 이름 순서로 놓는다. 폴더 안도 똑같이 한다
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
