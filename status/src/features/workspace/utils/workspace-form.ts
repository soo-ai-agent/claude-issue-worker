import type { Workspace } from "@/types/workspace";

/** 등록 칸에 적은 글로 작업 공간을 만듭니다. 브랜치를 비우면 workspace/이름 이에요. */
export function workspaceOfForm(name: string, branch: string, folder: string): Workspace {
  return { name: name.trim(), branch: branch.trim() || `workspace/${name.trim()}`, folder: folder.trim() };
}

/** 브랜치 칸의 예시 글입니다. 이름을 적으면 그 이름으로 바뀌어요. */
export function branchPlaceholder(name: string): string {
  return name.trim() === "" ? "workspace/이름" : `workspace/${name.trim()}`;
}
