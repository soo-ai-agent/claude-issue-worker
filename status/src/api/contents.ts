import { ApiError } from "@/api/common/api-error";
import { api } from "@/api/common/client";
import type { ContentEntry, FileContent } from "@/types/github";
import { decodeBase64Text, encodeBase64Text } from "@/utils/base64";

/** 저장소의 글 파일 하나입니다. sha 는 고쳐 쓸 때 GitHub 에 다시 보냅니다. */
export interface TextFile {
  readonly text: string;
  readonly sha: string;
}

export interface SavedText {
  readonly path: string;
  readonly text: string;
  // 새 파일은 sha 가 없다
  readonly sha: string | null;
  readonly message: string;
  // 비우면 기본 브랜치에 올린다
  readonly branch: string | null;
}

function contentsPath(path: string, ref: string | null): string {
  const query: string = ref === null ? "" : `?ref=${encodeURIComponent(ref)}`;
  return `/contents/${path.split("/").map(encodeURIComponent).join("/")}${query}`;
}

/**
 * 글 파일을 읽습니다. 파일이나 브랜치가 없으면 null 입니다.
 *
 * @param path - 저장소 맨 위에서 본 경로.
 * @param ref - 브랜치. null 이면 기본 브랜치입니다.
 */
export async function fetchTextFile(path: string, ref: string | null): Promise<TextFile | null> {
  try {
    const file: FileContent = await api.get<FileContent>(contentsPath(path, ref));
    return { text: decodeBase64Text(file.content), sha: file.sha };
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return null;
    }
    throw error;
  }
}

/** 폴더 안의 파일과 폴더입니다. 폴더가 없으면 빈 목록입니다. */
export async function fetchFolder(path: string, ref: string | null): Promise<readonly ContentEntry[]> {
  try {
    const entries: ContentEntry[] = await api.get<ContentEntry[]>(contentsPath(path, ref));
    return Array.isArray(entries) ? entries : [];
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return [];
    }
    throw error;
  }
}

/** 글 파일을 커밋으로 올립니다. 그사이 누가 고쳤으면 GitHub 이 409 로 거절합니다. */
export function saveTextFile(saved: SavedText): Promise<void> {
  return api.put(contentsPath(saved.path, null), {
    message: saved.message,
    content: encodeBase64Text(saved.text),
    ...(saved.sha === null ? {} : { sha: saved.sha }),
    ...(saved.branch === null ? {} : { branch: saved.branch }),
  });
}
