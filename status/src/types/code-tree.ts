import type { TreeEntry } from "@/types/tree-entry";

export interface CodeTree {
  readonly tree: readonly TreeEntry[];
  readonly truncated: boolean;
}
