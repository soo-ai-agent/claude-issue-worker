import { queryOptions } from "@tanstack/react-query";

import { REPOSITORY } from "@/config/dashboard";
import type { LineHistoryRange } from "@/features/editor/types";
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

type BlameAnswer = { errors: { message: string }[] } | { data: { repository: { object: { blame: { ranges: BlameRange[] } } | null } } };

interface BlameRange {
  startingLine: number;
  endingLine: number;
  commit: BlameCommit;
}

interface BlameCommit {
  oid: string;
  messageHeadline: string;
  committedDate: string;
  author: { name: string | null; user: { login: string } | null } | null;
}

export function lineHistoryOptions(ref: string, path: string, isEnabled: boolean) {
  return queryOptions({
    queryKey: ["line-history", ref, path],
    queryFn: (): Promise<LineHistoryRange[]> => getLineHistory(ref, path),
    enabled: isEnabled,
    staleTime: ref === "HEAD" ? 0 : Infinity,
  });
}

async function getLineHistory(ref: string, path: string): Promise<LineHistoryRange[]> {
  const [owner, name]: string[] = REPOSITORY.split("/");
  const answer: BlameAnswer = await api.post<BlameAnswer>(`${GITHUB_API}/graphql`, {
    query: QUERY,
    variables: { owner, name, ref, path },
  });
  return readLineHistory(answer);
}

export function readLineHistory(answer: BlameAnswer): LineHistoryRange[] {
  // GraphQL 은 실패해도 200 으로 답한다
  if ("errors" in answer) {
    throw new ApiError(403, "POST", "/graphql", answer.errors[0].message);
  }
  const ranges: BlameRange[] = answer.data.repository.object?.blame.ranges ?? [];
  return ranges.map(readRange);
}

function readRange({ startingLine, endingLine, commit }: BlameRange): LineHistoryRange {
  return {
    startLine: startingLine,
    endLine: endingLine,
    change: {
      sha: commit.oid,
      title: commit.messageHeadline,
      committedAt: commit.committedDate,
      author: commit.author?.user?.login ?? commit.author?.name ?? "",
      url: `https://github.com/${REPOSITORY}/commit/${commit.oid}`,
    },
  };
}
