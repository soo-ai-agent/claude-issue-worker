import { expect, test, vi } from "vitest";

import { getLiveFolderEntries, getTextFile } from "@/lib/github/contents";
import { changesOptions, getThreads } from "./workspace";

vi.mock("@/lib/github/contents", () => ({ getLiveFolderEntries: vi.fn(), getTextFile: vi.fn() }));

test("sha 가 바뀐 대화 파일만 다시 읽는다", async () => {
  const text = JSON.stringify({ title: "제목", turns: [] });
  vi.mocked(getTextFile).mockResolvedValue({ text, sha: "a" });
  vi.mocked(getLiveFolderEntries).mockResolvedValue([
    { name: "t.json", path: "threads/web/t.json", type: "file", sha: "a" },
  ]);

  await getThreads("web");
  const threads = await getThreads("web");
  expect(threads.map((thread) => thread.id)).toEqual(["t"]);
  expect(getTextFile).toHaveBeenCalledTimes(1);

  vi.mocked(getLiveFolderEntries).mockResolvedValue([
    { name: "t.json", path: "threads/web/t.json", type: "file", sha: "b" },
  ]);
  await getThreads("web");
  expect(getTextFile).toHaveBeenCalledTimes(2);
});

test("기준 브랜치가 다르면 변경분을 따로 기억한다", () => {
  const mainKey = changesOptions("main", "w/web").queryKey;
  expect(changesOptions("develop", "w/web").queryKey).not.toEqual(mainKey);
});
