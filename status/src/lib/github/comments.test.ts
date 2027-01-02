import { afterEach, beforeEach, expect, test, vi } from "vitest";

import type { Comment } from "@/types/github";

beforeEach((): void => {
  // 쓰기 권한 목록은 모듈이 잠깐 들고 있어 테스트마다 모듈을 새로 읽는다
  vi.resetModules();
});

afterEach((): void => {
  vi.unstubAllGlobals();
});

function stubGitHub(answerCollaborators: (page: string | null) => Response): string[] {
  const collaboratorUrls: string[] = [];
  vi.stubGlobal("fetch", (url: string): Promise<Response> => {
    if (url.includes("/collaborators")) {
      collaboratorUrls.push(url);
      return Promise.resolve(answerCollaborators(new URL(url).searchParams.get("page")));
    }
    const comments = [
      { body: "답", author_association: "COLLABORATOR", user: { login: "writer" } },
      { body: "답", author_association: "COLLABORATOR", user: { login: "reader" } },
      { body: "답", author_association: "NONE", user: { login: "outsider" } },
      { body: "답", author_association: "NONE", user: null },
    ];
    return Promise.resolve(Response.json(comments));
  });
  return collaboratorUrls;
}

async function readWriterMarks(): Promise<boolean[]> {
  const { getComments } = await import("./comments");
  const comments: Comment[] = await getComments(1);
  return comments.map((comment: Comment): boolean => comment.isFromWriter);
}

test("쓰기 권한이 있는 사람의 코멘트만 표시하고, 목록이 100명을 넘으면 다음 쪽도 읽는다", async (): Promise<void> => {
  const reader = { login: "reader", permissions: { push: false } };
  const writer = { login: "writer", permissions: { push: true } };
  stubGitHub((page: string | null): Response => Response.json(page === "1" ? Array(100).fill(reader) : [writer]));
  expect(await readWriterMarks()).toEqual([true, false, false, false]);
});

test("이슈를 여럿 읽어도 쓰기 권한 목록은 한 번만 묻는다", async (): Promise<void> => {
  const urls: string[] = stubGitHub((): Response => Response.json([]));
  const { getComments } = await import("./comments");
  await Promise.all([getComments(1), getComments(2)]);
  await getComments(3);
  expect(urls).toHaveLength(1);
});

test.each([403, 404])("쓰기 권한 목록을 거절(%i)당하면 저장소와의 관계로 표시한다", async (status: number): Promise<void> => {
  stubGitHub((): Response => Response.json({ message: "Must have push access" }, { status }));
  expect(await readWriterMarks()).toEqual([true, true, false, false]);
});

test("쓰기 권한 목록을 받지 못하고 실패하면 다음에 다시 묻는다", async (): Promise<void> => {
  const urls: string[] = stubGitHub((): Response => (urls.length === 1 ? new Response("", { status: 500 }) : Response.json([])));
  await expect(readWriterMarks()).rejects.toThrow("500");
  expect(await readWriterMarks()).toEqual([false, false, false, false]);
});
