import { ApiError } from "@/api/common/api-error";
import { api, GITHUB_API } from "@/api/common/client";
import { REPOSITORY } from "@/config/dashboard";

/** 줄을 마지막으로 고친 커밋 하나입니다. GitHub 에서 온 값은 확인한 뒤에만 담아요. */
export interface LineChange {
  readonly sha: string;
  // 커밋 메시지의 첫 줄
  readonly title: string;
  // ISO 시각
  readonly committedAt: string;
  // GitHub 계정 이름. 계정을 알 수 없으면 커밋에 적힌 이름, 그것도 없으면 빈 글자
  readonly author: string;
  // GitHub 의 그 커밋 화면. 응답의 주소를 쓰지 않고 sha 로 만든다
  readonly url: string;
}

/** 같은 커밋이 마지막으로 고친, 이어진 줄들입니다. 줄 번호는 1부터 세고 끝 줄을 포함해요. */
export interface LineHistoryRange {
  readonly startLine: number;
  readonly endLine: number;
  readonly change: LineChange;
}

export const lineHistoryQueryKeys = {
  file: (ref: string, path: string) => ["line-history", ref, path] as const,
};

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
export async function fetchLineHistory(ref: string, path: string): Promise<readonly LineHistoryRange[]> {
  const [owner, name]: string[] = REPOSITORY.split("/");
  const body: unknown = await api.post<unknown, unknown>(`${GITHUB_API}/graphql`, {
    query: QUERY,
    variables: { owner: owner, name: name, ref: ref, path: path },
  });
  return lineHistoryOf(body);
}
