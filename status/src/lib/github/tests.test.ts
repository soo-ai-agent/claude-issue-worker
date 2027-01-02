import { beforeEach, expect, test, vi } from "vitest";

import { ApiError } from "@/lib/api-error";
import { api } from "@/lib/api-client";
import { getTextFile } from "@/lib/github/contents";

import { getRepoSurvey, findLatestPr } from "./tests";

vi.mock("@/lib/api-client", () => ({ api: { get: vi.fn() } }));
vi.mock("@/lib/github/contents", () => ({
  NO_FILE: { text: "", sha: "" },
  getContentsPath: vi.fn(),
  getFolderEntries: vi.fn(),
  getTextFile: vi.fn(),
}));

test("결과 폴더 이름에서 가장 큰 PR 번호를 고른다", (): void => {
  expect(findLatestPr(["pr-9", "pr-28", "pr-3", "README.md", "pr-x", "pr-0", "pr-28-old"])).toBe(28);
  expect(findLatestPr([])).toBeNull();
  expect(findLatestPr(["notes"])).toBeNull();
});

beforeEach((): void => {
  vi.mocked(getTextFile).mockReset();
});

test("파일 목록에서 파일만 고르고 package.json 하나를 더 읽는다", async (): Promise<void> => {
  vi.mocked(api.get).mockResolvedValue({
    truncated: false,
    tree: [
      { path: "src", type: "tree" },
      { path: "package.json", type: "blob" },
    ],
  });
  vi.mocked(getTextFile).mockResolvedValue({ text: "{}", sha: "a" });
  expect(await getRepoSurvey()).toEqual({ paths: ["package.json"], manifest: "{}" });
  expect(getTextFile).toHaveBeenCalledTimes(1);
});

test("목록이 잘린 큰 저장소와 커밋이 없는 저장소(404, 409)는 null 이고 더 읽지 않는다", async (): Promise<void> => {
  vi.mocked(api.get).mockResolvedValue({
    truncated: true,
    tree: [{ path: "package.json", type: "blob" }],
  });
  expect(await getRepoSurvey()).toBeNull();
  for (const status of [404, 409]) {
    vi.mocked(api.get).mockRejectedValue(new ApiError(status, "GET", "/git/trees/HEAD"));
    expect(await getRepoSurvey()).toBeNull();
  }
  expect(getTextFile).not.toHaveBeenCalled();
});

test("다른 오류는 그대로 던져 화면이 읽기 실패로 알린다", async (): Promise<void> => {
  vi.mocked(api.get).mockRejectedValue(new ApiError(500, "GET", "/git/trees/HEAD"));
  await expect(getRepoSurvey()).rejects.toThrow();
});
