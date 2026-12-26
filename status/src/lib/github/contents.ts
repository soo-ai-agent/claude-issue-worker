import { ApiError } from "@/lib/api-error";
import { api } from "@/lib/api-client";
import { REPOSITORY } from "@/config/dashboard";
import type { ContentEntry } from "@/types/github/content-entry";
import type { FileContent } from "@/types/github/file-content";
import { readBase64Text, makeBase64Text } from "@/utils/base64";

export interface TextFile {
  readonly text: string;
  readonly sha: string;
}

export interface SavedText {
  readonly path: string;
  readonly text: string;
  readonly sha: string | null;
  readonly message: string;
  readonly branch: string | null;
  readonly repositoryApiUrl?: string;
}

export function getContentsPath(path: string, ref: string | null, repositoryApiUrl: string = ""): string {
  const query: string = ref === null ? "" : `?ref=${encodeURIComponent(ref)}`;
  return `${repositoryApiUrl}/contents/${path.split("/").map(encodeURIComponent).join("/")}${query}`;
}

export function getGitHubFileUrl(ref: string, path: string): string {
  return `https://github.com/${REPOSITORY}/blob/${ref.split("/").map(encodeURIComponent).join("/")}/${path.split("/").map(encodeURIComponent).join("/")}`;
}

const BINARY_PATTERN: RegExp = /\.(png|jpe?g|gif|webp|ico|bmp|pdf|zip|gz|tar|woff2?|ttf|otf|eot|mp3|mp4|mov|webm|wasm|jar)$/i;

export function isBinaryPath(path: string): boolean {
  return BINARY_PATTERN.test(path);
}

// JSON 으로 받으면 1MB 가 넘는 파일은 내용이 비어 오므로 원문으로 받는다
const RAW_MEDIA_TYPE: string = "application/vnd.github.raw";

// 글로 받으면 브라우저가 UTF-8 이 아닌 글자를 바꾸고 BOM 을 떼서, 고쳐 올릴 때 파일이 망가진다
export async function fetchFileBytes(path: string, ref: string): Promise<Uint8Array> {
  const blob: Blob = await api.getBlob(getContentsPath(path, ref), RAW_MEDIA_TYPE);
  return new Uint8Array(await blob.arrayBuffer());
}

export function fetchRawText(path: string, ref: string): Promise<string> {
  return api.getText(getContentsPath(path, ref), RAW_MEDIA_TYPE);
}

export async function fetchTextFile(path: string, ref: string | null, repositoryApiUrl: string = "", live: boolean = false): Promise<TextFile | null> {
  try {
    const file: FileContent = await api.get<FileContent>(getContentsPath(path, ref, repositoryApiUrl), live);
    return { text: readBase64Text(file.content), sha: file.sha };
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return null;
    }
    throw error;
  }
}

export async function fetchFolder(path: string, ref: string | null, live: boolean = false): Promise<readonly ContentEntry[]> {
  try {
    const entries: ContentEntry[] | FileContent = await api.get<ContentEntry[] | FileContent>(getContentsPath(path, ref), live);
    return Array.isArray(entries) ? entries : [];
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return [];
    }
    throw error;
  }
}

export function saveTextFile(saved: SavedText): Promise<void> {
  return api.put(getContentsPath(saved.path, null, saved.repositoryApiUrl), {
    message: saved.message,
    content: makeBase64Text(saved.text),
    ...(saved.sha === null ? {} : { sha: saved.sha }),
    ...(saved.branch === null ? {} : { branch: saved.branch }),
  });
}
