import { queryOptions } from "@tanstack/react-query";

import { REPOSITORY } from "@/config/dashboard";
import type { LineHistoryRange } from "@/features/editor/types/line-history-range";
import { api, GITHUB_API } from "@/lib/api-client";
import { ApiError } from "@/lib/api-error";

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

export function lineHistoryOptions(ref: string, path: string, isEnabled: boolean) {
  return queryOptions({
    queryKey: ["line-history", ref, path],
    queryFn: (): Promise<LineHistoryRange[]> => getLineHistory(ref, path),
    enabled: isEnabled,
    staleTime: ref === "HEAD" ? 0 : Infinity,
  });
}

async function getLineHistory(ref: string, path: string): Promise<LineHistoryRange[]> {
  const [owner, name] = REPOSITORY.split("/");
  const body: unknown = await api.post<unknown>(`${GITHUB_API}/graphql`, {
    query: QUERY,
    variables: { owner, name, ref, path },
  });
  return readLineHistory(body);
}

export function readLineHistory(body: unknown): LineHistoryRange[] {
  // GraphQL 은 실패해도 200 으로 답한다
  const errors: unknown[] = readList(readField(body, "errors"));
  if (typeof body !== "object" || body === null || errors.length > 0) {
    throw new ApiError(403, "POST", "/graphql", readText(readField(errors[0], "message")));
  }
  const repository: unknown = readField(readField(body, "data"), "repository");
  const blame: unknown = readField(readField(repository, "object"), "blame");
  const ranges: unknown[] = readList(readField(blame, "ranges"));
  return ranges.map(readRange).filter((range: LineHistoryRange | null): range is LineHistoryRange => range !== null);
}

function readRange(value: unknown): LineHistoryRange | null {
  const startLine: unknown = readField(value, "startingLine");
  const endLine: unknown = readField(value, "endingLine");
  if (!isLineNumber(startLine) || !isLineNumber(endLine) || endLine < startLine) {
    return null;
  }
  const commit: unknown = readField(value, "commit");
  const sha: string = readText(readField(commit, "oid"));
  const committedAt: string = readText(readField(commit, "committedDate"));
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

function readAuthor(author: unknown): string {
  const login: string = readText(readField(readField(author, "user"), "login"));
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
