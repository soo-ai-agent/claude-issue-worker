import { ApiError } from "@/lib/api-error";
import { api } from "@/lib/api-client";
import { REPOSITORY } from "@/config/dashboard";
import type { ContentEntry } from "@/types/github/content-entry";
import type { FileContent } from "@/types/github/file-content";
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
  // 다른 저장소에 올릴 때 그 저장소의 API 주소(GITHUB_API/repos/소유자/이름). 없으면 이 저장소
  readonly repositoryUrl?: string;
}

// repositoryUrl 이 빈 글자면 이 저장소 아래 경로, 아니면 그 저장소의 주소다
export function contentsPath(path: string, ref: string | null, repositoryUrl: string = ""): string {
  const query: string = ref === null ? "" : `?ref=${encodeURIComponent(ref)}`;
  return `${repositoryUrl}/contents/${path.split("/").map(encodeURIComponent).join("/")}${query}`;
}

/** GitHub 의 그 파일 화면 주소입니다. ref 는 브랜치나 커밋이에요. 경로의 #, ?, 공백이 주소를 끊지 않게 마디마다 감싸요. */
export function githubFileUrl(ref: string, path: string): string {
  return `https://github.com/${REPOSITORY}/blob/${ref.split("/").map(encodeURIComponent).join("/")}/${path.split("/").map(encodeURIComponent).join("/")}`;
}

// 글이 아닌 파일은 받아도 깨진 글자만 보이므로 GitHub 에서 열게 한다
const BINARY_PATTERN: RegExp = /\.(png|jpe?g|gif|webp|ico|bmp|pdf|zip|gz|tar|woff2?|ttf|otf|eot|mp3|mp4|mov|webm|wasm|jar)$/i;

/** 글로 보여 줄 수 없는 파일이면 true 입니다. */
export function isBinaryPath(path: string): boolean {
  return BINARY_PATTERN.test(path);
}

// 원문(raw)으로 받는다. JSON 으로 받으면 1MB 가 넘는 파일은 내용이 비어 와서 빈 파일로 잘못 보인다
const RAW_MEDIA_TYPE: string = "application/vnd.github.raw";

/**
 * 파일을 바이트 그대로 받습니다. 파일이 없으면 ApiError(404) 로 실패해요.
 * 글로 받으면(response.text) 브라우저가 UTF-8 이 아닌 글자를 � 로 바꾸고 맨 앞의 BOM 을 떼서, 고쳐 올릴 때 파일이 망가집니다.
 */
export async function fetchFileBytes(path: string, ref: string): Promise<Uint8Array> {
  const blob: Blob = await api.getBlob(contentsPath(path, ref), RAW_MEDIA_TYPE);
  return new Uint8Array(await blob.arrayBuffer());
}

/** 파일의 원문을 글로 받습니다. 파일이 없으면 ApiError(404) 로 실패해요. */
export function fetchRawText(path: string, ref: string): Promise<string> {
  return api.getText(contentsPath(path, ref), RAW_MEDIA_TYPE);
}

/**
 * 글 파일을 읽습니다. 파일이나 브랜치가 없으면 null 입니다.
 *
 * @param path - 저장소 맨 위에서 본 경로.
 * @param ref - 브랜치. null 이면 기본 브랜치입니다.
 * @param repositoryUrl - 다른 저장소의 API 주소. 비우면 이 저장소입니다.
 * @param live - 몇 초마다 다시 읽는 파일이면 true. api.get 을 보세요.
 */
export async function fetchTextFile(path: string, ref: string | null, repositoryUrl: string = "", live: boolean = false): Promise<TextFile | null> {
  try {
    const file: FileContent = await api.get<FileContent>(contentsPath(path, ref, repositoryUrl), live);
    return { text: decodeBase64Text(file.content), sha: file.sha };
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return null;
    }
    throw error;
  }
}

/** 폴더 안의 파일과 폴더입니다. 폴더가 없으면 빈 목록입니다. */
export async function fetchFolder(path: string, ref: string | null, live: boolean = false): Promise<readonly ContentEntry[]> {
  try {
    // GitHub 은 경로가 폴더면 목록을, 파일이면 그 파일 하나(객체)를 준다. 파일이면 안에 든 것이 없다
    const entries: ContentEntry[] | FileContent = await api.get<ContentEntry[] | FileContent>(contentsPath(path, ref), live);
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
  return api.put(contentsPath(saved.path, null, saved.repositoryUrl), {
    message: saved.message,
    content: encodeBase64Text(saved.text),
    ...(saved.sha === null ? {} : { sha: saved.sha }),
    ...(saved.branch === null ? {} : { branch: saved.branch }),
  });
}
