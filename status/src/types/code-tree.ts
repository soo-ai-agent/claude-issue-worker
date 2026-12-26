import type { TreeEntry } from "@/types/tree-entry";

/** 커밋 하나의 파일 목록(GitHub 의 git/trees 응답)입니다. */
export interface CodeTree {
  readonly tree: readonly TreeEntry[];
  // 저장소가 너무 커서 GitHub 이 목록의 일부만 줬다
  readonly truncated: boolean;
}
