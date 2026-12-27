import type { Workspace } from "@/types/shared";

export function makeWorkspace(name: string, branch: string, folder: string): Workspace {
  return {
    name: name.trim(),
    branch: branch.trim() || `workspace/${name.trim()}`,
    folder: folder.trim(),
  };
}

export function getBranchPlaceholder(name: string): string {
  return name.trim() === "" ? "workspace/이름" : `workspace/${name.trim()}`;
}
