import { api } from "@/lib/api-client";
import { getOrNull } from "@/lib/api-error";
import { loadToken } from "@/lib/token";
import type { Comment } from "@/types/github";

// GitHub 은 오래된 것부터 주므로 첫 쪽만 읽으면 가장 새 것이 빠진다
export async function getAllPages<Item>(path: string): Promise<Item[]> {
  const items: Item[] = [];
  let page: number = 1;
  while (true) {
    const part: Item[] = await api.get<Item[]>(`${path}?per_page=100&page=${page}`);
    items.push(...part);
    if (part.length < 100) {
      return items;
    }
    page += 1;
  }
}

interface Collaborator {
  login: string;
  permissions: { push: boolean };
}

const WRITERS_KEEP_MS: number = 60_000;
let writersRequest: Promise<string[] | null> | null = null;
// 토큰마다 이 목록을 볼 수 있는지가 다르다
let writersToken: string | null = null;

function forgetWriters(): void {
  writersRequest = null;
}

// 이슈마다, 새로 읽을 때마다 같은 목록을 다시 묻지 않게 잠깐 함께 쓴다
function getWriterLogins(): Promise<string[] | null> {
  const token: string | null = loadToken();
  if (writersRequest === null || writersToken !== token) {
    writersToken = token;
    writersRequest = readWriterLogins();
    writersRequest.catch(forgetWriters);
    setTimeout(forgetWriters, WRITERS_KEEP_MS);
  }
  return writersRequest;
}

async function readWriterLogins(): Promise<string[] | null> {
  // GitHub 은 쓰기 권한이 없는 토큰에 이 목록을 주지 않는다
  const collaborators: Collaborator[] | null = await getOrNull(getAllPages<Collaborator>("/collaborators"), [403, 404]);
  if (collaborators === null) {
    return null;
  }
  // 관리자도 push 가 true 로 온다
  const writers: Collaborator[] = collaborators.filter((collaborator: Collaborator): boolean => collaborator.permissions.push);
  return writers.map((writer: Collaborator): string => writer.login);
}

export async function getComments(number: number): Promise<Comment[]> {
  const [comments, writerLogins] = await Promise.all([getAllPages<Comment>(`/issues/${number}/comments`), getWriterLogins()]);
  if (writerLogins === null) {
    return comments;
  }
  return comments.map((comment: Comment): Comment => {
    const isFromWriter: boolean = comment.user !== null && writerLogins.includes(comment.user.login);
    return { ...comment, isFromWriter };
  });
}
