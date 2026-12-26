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

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;
const readText = (value: unknown): string => (typeof value === "string" ? value : "");

// sha 는 링크 주소에 들어가므로 16진수가 아니면 버린다
function readRange(value: unknown): LineHistoryRange | null {
  if (!isRecord(value) || !isRecord(value.commit)) {
    return null;
  }
  const { startingLine, endingLine, commit } = value;
  const sha: string = readText(commit.oid);
  const committedAt: string = readText(commit.committedDate);
  if (
    typeof startingLine !== "number" || typeof endingLine !== "number" || !Number.isInteger(startingLine) || !Number.isInteger(endingLine)
    || startingLine < 1 || endingLine < startingLine || !/^[0-9a-f]{40,64}$/.test(sha) || Number.isNaN(Date.parse(committedAt))
  ) {
    return null;
  }
  const author: unknown = commit.author;
  const user: unknown = isRecord(author) ? author.user : null;
  return {
    startLine: startingLine,
    endLine: endingLine,
    change: {
      sha: sha,
      title: readText(commit.messageHeadline),
      committedAt: committedAt,
      author: (isRecord(user) ? readText(user.login) : "") || (isRecord(author) ? readText(author.name) : ""),
      url: `https://github.com/${REPOSITORY}/commit/${sha}`,
    },
  };
}

export function readLineHistory(body: unknown): readonly LineHistoryRange[] {
  if (!isRecord(body) || Array.isArray(body.errors) && body.errors.length > 0) {
    // GraphQL 은 실패해도 200 으로 답해서 errors 를 보고 실패로 바꾼다
    const first: unknown = isRecord(body) && Array.isArray(body.errors) ? body.errors[0] : null;
    throw new ApiError(403, "POST", "/graphql", isRecord(first) ? readText(first.message) : "");
  }
  const repository: unknown = isRecord(body.data) ? body.data.repository : null;
  const object: unknown = isRecord(repository) ? repository.object : null;
  const blame: unknown = isRecord(object) ? object.blame : null;
  const ranges: unknown = isRecord(blame) ? blame.ranges : null;
  return (Array.isArray(ranges) ? ranges : []).map(readRange).filter((range: LineHistoryRange | null) => range !== null);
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
