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
const writersByToken: Map<string, Promise<string[] | null>> = new Map<string, Promise<string[] | null>>();

function getWriterLogins(): Promise<string[] | null> {
  const token: string = loadToken();
  const sharedRequest: Promise<string[] | null> | undefined = writersByToken.get(token);
  if (sharedRequest !== undefined) {
    return sharedRequest;
  }
  const request: Promise<string[] | null> = readWriterLogins();
  const forgetWriters = (): boolean => writersByToken.delete(token);
  writersByToken.set(token, request);
  request.catch(forgetWriters);
  setTimeout(forgetWriters, WRITERS_KEEP_MS);
  return request;
}

async function readWriterLogins(): Promise<string[] | null> {
  // GitHub 은 쓰기 권한이 없는 토큰에 이 목록을 주지 않는다
  const collaborators: Collaborator[] | null = await getOrNull(getAllPages<Collaborator>("/collaborators"), [403, 404]);
  if (collaborators === null) {
    return null;
  }
  const writers: Collaborator[] = collaborators.filter((collaborator: Collaborator): boolean => collaborator.permissions.push);
  return writers.map((writer: Collaborator): string => writer.login);
}

export interface CommentResponse extends Omit<Comment, "user" | "isFromWriter"> {
  author_association: string;
  // 계정을 지운 사람의 코멘트는 null 로 온다
  user: { login: string } | null;
}

// 읽기만 하는 협업자도 COLLABORATOR 라서, 쓰기 권한 목록을 받지 못했을 때만 쓴다
const WRITER_ASSOCIATIONS: string[] = ["OWNER", "MEMBER", "COLLABORATOR"];

export function readComment({ author_association, user, ...comment }: CommentResponse): Comment {
  return { ...comment, user: { login: user?.login ?? "" }, isFromWriter: WRITER_ASSOCIATIONS.includes(author_association) };
}

export async function getComments(number: number): Promise<Comment[]> {
  const [responses, writerLogins]: [CommentResponse[], string[] | null] = await Promise.all([getAllPages<CommentResponse>(`/issues/${number}/comments`), getWriterLogins()]);
  const comments: Comment[] = responses.map(readComment);
  if (writerLogins === null) {
    return comments;
  }
  return comments.map((comment: Comment): Comment => ({ ...comment, isFromWriter: writerLogins.includes(comment.user.login) }));
}
