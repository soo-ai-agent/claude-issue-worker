import { expect, it } from "vitest";

import { getChangedPaths, filterEntriesByPath, getFilePaths, findTabAfterClose, getTabPaths } from "@/features/editor/utils/file-list";
import type { ChangedFile } from "@/types/changed-file";
import type { TreeEntry } from "@/types/tree-entry";

const ENTRIES: TreeEntry[] = [
  { path: "src", type: "tree" },
  { path: "src/a.ts", type: "blob" },
  { path: "src/b.ts", type: "blob" },
  { path: "docs", type: "tree" },
] as TreeEntry[];
const KNOWN: Set<string> = getFilePaths(ENTRIES);

it("폴더는 파일 경로에 넣지 않고, 지워진 파일은 바뀐 파일에 넣지 않는다", (): void => {
  expect([...KNOWN]).toEqual(["src/a.ts", "src/b.ts"]);
  expect([...getChangedPaths([{ filename: "src/b.ts" }, { filename: "gone.ts" }] as ChangedFile[], KNOWN)]).toEqual(["src/b.ts"]);
});

it("고른 파일과 그 파일이 든 폴더만 남긴다", (): void => {
  expect(filterEntriesByPath(ENTRIES, new Set(["src/a.ts"])).map((entry: TreeEntry): string => entry.path)).toEqual(["src", "src/a.ts"]);
});

it("탭은 연 순서대로 겹치지 않게 둔다", (): void => {
  expect(getTabPaths(["src/b.ts", "gone.ts"], ["src/b.ts"], "src/a.ts", KNOWN)).toEqual(["src/b.ts", "src/a.ts"]);
});

it("탭을 닫으면 그 자리에 온 탭을, 마지막이었으면 앞 탭을 고른다", (): void => {
  expect(findTabAfterClose(["a", "b", "c"], "b")).toBe("c");
  expect(findTabAfterClose(["a", "b", "c"], "c")).toBe("b");
  expect(findTabAfterClose(["a"], "a")).toBeNull();
});
