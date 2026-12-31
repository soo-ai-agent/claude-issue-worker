import type { Thread } from "@/types/shared";
import { expect, test, vi } from "vitest";

import { getLiveFolderEntries, getTextFile } from "@/lib/github/contents";
import { getThreads } from "./workspace";

vi.mock("@/lib/github/contents", () => ({ getLiveFolderEntries: vi.fn(), getTextFile: vi.fn() }));

test("sha 가 바뀐 대화 파일만 다시 읽는다", async (): Promise<void> => {
  const text: string = JSON.stringify({ title: "제목", turns: [] });
  vi.mocked(getTextFile).mockResolvedValue({ text, sha: "a" });
  vi.mocked(getLiveFolderEntries).mockResolvedValue([{ name: "t.json", path: "threads/web/t.json", type: "file", sha: "a" }]);

  await getThreads("web");
  const threads: Thread[] = await getThreads("web");
  expect(threads.map((thread: Thread): string => thread.id)).toEqual(["t"]);
  expect(getTextFile).toHaveBeenCalledTimes(1);

  vi.mocked(getLiveFolderEntries).mockResolvedValue([{ name: "t.json", path: "threads/web/t.json", type: "file", sha: "b" }]);
  await getThreads("web");
  expect(getTextFile).toHaveBeenCalledTimes(2);
});
