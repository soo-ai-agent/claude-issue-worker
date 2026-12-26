import { queryOptions } from "@tanstack/react-query";

import { ApiError } from "@/lib/api-error";
import { api, GITHUB_API } from "@/lib/api-client";
import { REPOSITORY } from "@/config/dashboard";
import type { LineHistoryRange } from "@/features/editor/types/line-history-range";

const QUERY: string = `query($owner: String!, $name: String!, $ref: String!, $path: String!) {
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
const SHA: RegExp = /^[0-9a-f]{40,64}$/;

function readField(value: unknown, name: string): unknown {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>)[name] : null;
}

function readText(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function readList(value: unknown): readonly unknown[] {
  return Array.isArray(value) ? value : [];
}

function isLineNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1;
}

function readAuthor(author: unknown): string {
  const login: string = readText(readField(readField(author, "user"), "login"));
  return login === "" ? readText(readField(author, "name")) : login;
}

function readRange(value: unknown): LineHistoryRange | null {
  const startingLine: unknown = readField(value, "startingLine");
  const endingLine: unknown = readField(value, "endingLine");
  if (!isLineNumber(startingLine) || !isLineNumber(endingLine) || endingLine < startingLine) {
    return null;
  }
  const commit: unknown = readField(value, "commit");
  const sha: string = readText(readField(commit, "oid"));
  const committedAt: string = readText(readField(commit, "committedDate"));
  if (!SHA.test(sha) || Number.isNaN(Date.parse(committedAt))) {
    return null;
  }
  return {
    startLine: startingLine,
    endLine: endingLine,
    change: {
      sha: sha,
      title: readText(readField(commit, "messageHeadline")),
      committedAt: committedAt,
      author: readAuthor(readField(commit, "author")),
      url: `https://github.com/${REPOSITORY}/commit/${sha}`,
    },
  };
}

export function readLineHistory(body: unknown): readonly LineHistoryRange[] {
  // GraphQL 은 실패해도 200 으로 답해서 errors 를 보고 실패로 바꾼다
  const errors: readonly unknown[] = readList(readField(body, "errors"));
  if (typeof body !== "object" || body === null || errors.length > 0) {
    throw new ApiError(403, "POST", "/graphql", readText(readField(errors[0], "message")));
  }
  const repository: unknown = readField(readField(body, "data"), "repository");
  const blame: unknown = readField(readField(repository, "object"), "blame");
  const ranges: readonly unknown[] = readList(readField(blame, "ranges"));
  return ranges.map(readRange).filter((range: LineHistoryRange | null): range is LineHistoryRange => range !== null);
}

async function fetchLineHistory(ref: string, path: string): Promise<readonly LineHistoryRange[]> {
  const [owner, name]: string[] = REPOSITORY.split("/");
  const body: unknown = await api.post<unknown, unknown>(`${GITHUB_API}/graphql`, {
    query: QUERY,
    variables: { owner: owner, name: name, ref: ref, path: path },
  });
  return readLineHistory(body);
}

export function lineHistoryOptions(ref: string, path: string, isEnabled: boolean) {
  return queryOptions({
    queryKey: ["line-history", ref, path],
    queryFn: (): Promise<readonly LineHistoryRange[]> => fetchLineHistory(ref, path),
    enabled: isEnabled,
    // HEAD 가 가리키는 커밋은 바뀌지만, 커밋 번호로 읽은 기록은 바뀌지 않는다
    staleTime: ref === "HEAD" ? 0 : Infinity,
  });
}
