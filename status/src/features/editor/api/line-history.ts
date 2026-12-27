// 줄마다 마지막으로 고친 커밋을 GitHub 에서 읽는다(git blame)
import { queryOptions } from "@tanstack/react-query";

import { REPOSITORY } from "@/config/dashboard";
import type { LineHistoryRange } from "@/features/editor/types";
import { api, GITHUB_API } from "@/lib/api-client";
import { ApiError } from "@/lib/api-error";

const QUERY = `query($owner: String!, $name: String!, $ref: String!, $path: String!) {
  repository(owner: $owner, name: $name) {
    object(expression: $ref) {
      ... on Commit {
        blame(path: $path) {
          ranges { startingLine endingLine commit { oid messageHeadline committedDate author { name user { login } } } }
        }
      }
    }
  }
}`;

// sha 는 링크 주소에 들어가므로 16진수가 아니면 버린다
const SHA = /^[0-9a-f]{40,64}$/;

export function lineHistoryOptions(ref: string, path: string, isEnabled: boolean) {
  return queryOptions({
    queryKey: ["line-history", ref, path],
    queryFn: () => fetchLineHistory(ref, path),
    enabled: isEnabled,
    // HEAD 가 가리키는 커밋은 바뀌지만, 커밋 번호로 읽은 기록은 바뀌지 않는다
    staleTime: ref === "HEAD" ? 0 : Infinity,
  });
}

async function fetchLineHistory(ref: string, path: string): Promise<LineHistoryRange[]> {
  const [owner, name] = REPOSITORY.split("/");
  const body = await api.post<unknown>(`${GITHUB_API}/graphql`, {
    query: QUERY,
    variables: { owner, name, ref, path },
  });
  return readLineHistory(body);
}

export function readLineHistory(body: unknown): LineHistoryRange[] {
  // GraphQL 은 실패해도 200 으로 답해서 errors 를 보고 실패로 바꾼다
  const errors = readList(readField(body, "errors"));
  if (typeof body !== "object" || body === null || errors.length > 0) {
    throw new ApiError(403, "POST", "/graphql", readText(readField(errors[0], "message")));
  }
  const repository = readField(readField(body, "data"), "repository");
  const blame = readField(readField(repository, "object"), "blame");
  const ranges = readList(readField(blame, "ranges"));
  return ranges.map(readRange).filter((range) => range !== null);
}

// 모양이 맞지 않으면 null 을 돌려준다
function readRange(value: unknown): LineHistoryRange | null {
  const startLine = readField(value, "startingLine");
  const endLine = readField(value, "endingLine");
  if (!isLineNumber(startLine) || !isLineNumber(endLine) || endLine < startLine) {
    return null;
  }
  const commit = readField(value, "commit");
  const sha = readText(readField(commit, "oid"));
  const committedAt = readText(readField(commit, "committedDate"));
  if (!SHA.test(sha) || Number.isNaN(Date.parse(committedAt))) {
    return null;
  }
  return {
    startLine,
    endLine,
    change: {
      sha,
      title: readText(readField(commit, "messageHeadline")),
      committedAt,
      author: readAuthor(readField(commit, "author")),
      url: `https://github.com/${REPOSITORY}/commit/${sha}`,
    },
  };
}

// GitHub 계정이 있으면 계정 이름을, 없으면 커밋에 적힌 이름을 쓴다
function readAuthor(author: unknown): string {
  const login = readText(readField(readField(author, "user"), "login"));
  return login === "" ? readText(readField(author, "name")) : login;
}

function readField(value: unknown, name: string): unknown {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  return (value as Record<string, unknown>)[name];
}

function readText(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function readList(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function isLineNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1;
}
