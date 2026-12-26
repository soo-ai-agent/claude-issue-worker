import { queryOptions } from "@tanstack/react-query";

import { ApiError } from "@/lib/api-error";
import { api, GITHUB_API } from "@/lib/api-client";
import { REPOSITORY } from "@/config/dashboard";
import type { LineHistoryRange } from "@/features/editor/types/line-history-range";

// GitHub REST 에는 줄마다의 기록이 없어 GraphQL 로 읽는다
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
const textOf = (value: unknown): string => (typeof value === "string" ? value : "");

// 모양이 맞지 않는 구간은 버린다. 주소로 쓰는 sha 는 16진수만 받는다
function rangeOf(value: unknown): LineHistoryRange | null {
  if (!isRecord(value) || !isRecord(value.commit)) {
    return null;
  }
  const { startingLine, endingLine, commit } = value;
  const sha: string = textOf(commit.oid);
  const committedAt: string = textOf(commit.committedDate);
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
      title: textOf(commit.messageHeadline),
      committedAt: committedAt,
      author: (isRecord(user) ? textOf(user.login) : "") || (isRecord(author) ? textOf(author.name) : ""),
      url: `https://github.com/${REPOSITORY}/commit/${sha}`,
    },
  };
}

/** GraphQL 응답에서 줄 구간을 꺼냅니다. 파일이나 커밋이 없으면 빈 목록이에요. GraphQL 이 오류를 알렸으면 던져요. */
export function lineHistoryOf(body: unknown): readonly LineHistoryRange[] {
  if (!isRecord(body) || Array.isArray(body.errors) && body.errors.length > 0) {
    // GraphQL 은 실패도 200 으로 답한다. 권한이 없을 때가 가장 흔해 403 으로 알린다
    const first: unknown = isRecord(body) && Array.isArray(body.errors) ? body.errors[0] : null;
    throw new ApiError(403, "POST", "/graphql", isRecord(first) ? textOf(first.message) : "");
  }
  const repository: unknown = isRecord(body.data) ? body.data.repository : null;
  const object: unknown = isRecord(repository) ? repository.object : null;
  const blame: unknown = isRecord(object) ? object.blame : null;
  const ranges: unknown = isRecord(blame) ? blame.ranges : null;
  return (Array.isArray(ranges) ? ranges : []).map(rangeOf).filter((range: LineHistoryRange | null) => range !== null);
}

/**
 * 파일의 줄마다 그 줄을 마지막으로 고친 커밋을 읽습니다.
 *
 * @param ref - 파일을 읽는 기준. 커밋 번호나 브랜치 이름.
 * @param path - 저장소 안의 파일 경로.
 */
async function fetchLineHistory(ref: string, path: string): Promise<readonly LineHistoryRange[]> {
  const [owner, name]: string[] = REPOSITORY.split("/");
  const body: unknown = await api.post<unknown, unknown>(`${GITHUB_API}/graphql`, {
    query: QUERY,
    variables: { owner: owner, name: name, ref: ref, path: path },
  });
  return lineHistoryOf(body);
}

/**
 * 줄마다 마지막으로 고친 때 조회의 옵션입니다. 「줄마다 고친 때 보기」를 켰을 때만 읽어요(isEnabled).
 * 커밋 번호가 키에 있어, 새 커밋이 올라오면 그 커밋의 기록을 다시 읽어요.
 */
export function lineHistoryOptions(ref: string, path: string, isEnabled: boolean) {
  return queryOptions({
    queryKey: ["line-history", ref, path],
    queryFn: (): Promise<readonly LineHistoryRange[]> => fetchLineHistory(ref, path),
    enabled: isEnabled,
    // 커밋 번호로 읽은 기록은 바뀌지 않는다. 껐다 켤 때마다 다시 읽지 않는다. HEAD(아직 커밋이 없는 이슈)는 가리키는 커밋이 바뀔 수 있다
    staleTime: ref === "HEAD" ? 0 : Infinity,
  });
}
