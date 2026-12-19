import { expect, test, vi } from "vitest";

import { fetchFolder, fetchTextFile } from "@/api/contents";
import type { Thread } from "@/features/workspace/types/workspace";

import { fetchThreads } from "./workspace";

vi.mock("@/api/contents", () => ({ fetchFolder: vi.fn(), fetchTextFile: vi.fn() }));

test("sha 가 바뀐 대화 파일만 다시 읽는다", async () => {
  const text: string = JSON.stringify({ title: "제목", turns: [] });
  vi.mocked(fetchTextFile).mockResolvedValue({ text: text, sha: "a" });
  vi.mocked(fetchFolder).mockResolvedValue([{ name: "t.json", path: "threads/web/t.json", type: "file", sha: "a" }]);

  await fetchThreads("web");
  const threads: readonly Thread[] = await fetchThreads("web");
  expect(threads.map((thread: Thread) => thread.id)).toEqual(["t"]);
  expect(fetchTextFile).toHaveBeenCalledTimes(1);

  vi.mocked(fetchFolder).mockResolvedValue([{ name: "t.json", path: "threads/web/t.json", type: "file", sha: "b" }]);
  await fetchThreads("web");
  expect(fetchTextFile).toHaveBeenCalledTimes(2);
});
