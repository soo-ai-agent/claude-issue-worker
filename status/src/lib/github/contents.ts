// 저장소의 파일과 폴더를 읽고 쓴다
import { getOrNull } from "@/lib/api-error";
import { api } from "@/lib/api-client";
import { REPOSITORY } from "@/config/dashboard";
import { readBase64Text, makeBase64Text } from "@/utils/base64";
import type { ContentEntry, FileContent } from "@/types/github";

export interface TextFile {
  text: string;
  // 파일 내용의 번호. 저장할 때 함께 보내면, 그 사이 남이 고친 파일을 덮지 않고 거절한다
  sha: string;
}

interface SavedText {
  path: string;
  text: string;
  sha: string | null;
  message: string;
  branch: string | null;
  repositoryApiUrl?: string;
}

function encodePath(path: string): string {
  return path.split("/").map(encodeURIComponent).join("/");
}

export function getContentsPath(
  path: string,
  ref: string | null,
  repositoryApiUrl: string = "",
): string {
  // ref 는 브랜치 이름이나 커밋 번호다. 없으면 기본 브랜치에서 읽는다
  const query = ref === null ? "" : `?ref=${encodeURIComponent(ref)}`;
  return `${repositoryApiUrl}/contents/${encodePath(path)}${query}`;
}

export function getGitHubFileUrl(ref: string, path: string): string {
  return `https://github.com/${REPOSITORY}/blob/${encodePath(ref)}/${encodePath(path)}`;
}

// 글이 아닌 파일의 확장자. 예: logo.png
const BINARY_PATTERN =
  /\.(png|jpe?g|gif|webp|ico|bmp|pdf|zip|gz|tar|woff2?|ttf|otf|eot|mp3|mp4|mov|webm|wasm|jar)$/i;

export function isBinaryPath(path: string): boolean {
  return BINARY_PATTERN.test(path);
}

// JSON 으로 받으면 1MB 가 넘는 파일은 내용이 비어 오므로 원문으로 받는다
export const RAW_MEDIA_TYPE = "application/vnd.github.raw";

// 글로 받으면 브라우저가 UTF-8 이 아닌 글자를 바꾸고 BOM 을 떼서, 고쳐 올릴 때 파일이 망가진다
export async function fetchFileBytes(path: string, ref: string): Promise<Uint8Array> {
  const blob = await api.getBlob(getContentsPath(path, ref), RAW_MEDIA_TYPE);
  return new Uint8Array(await blob.arrayBuffer());
}

export function fetchRawText(path: string, ref: string): Promise<string> {
  return api.getText(getContentsPath(path, ref), RAW_MEDIA_TYPE);
}

async function readTextFile(request: Promise<FileContent>): Promise<TextFile | null> {
  const file = await getOrNull(request, [404]);
  if (file === null) {
    return null;
  }
  // GitHub 는 1MB 를 넘는 파일의 content 를 비워 보내고, 내용은 blob 으로만 준다
  const isContentMissing = file.content === "" && file.size !== 0;
  if (isContentMissing) {
    const blob = await api.get<{ content: string }>(file.git_url);
    return { text: readBase64Text(blob.content), sha: file.sha };
  }
  return { text: readBase64Text(file.content), sha: file.sha };
}

export async function fetchTextFile(
  path: string,
  ref: string | null,
  repositoryApiUrl: string = "",
): Promise<TextFile | null> {
  return readTextFile(api.get<FileContent>(getContentsPath(path, ref, repositoryApiUrl)));
}

export async function fetchLiveTextFile(path: string, ref: string): Promise<TextFile | null> {
  return readTextFile(api.getLive<FileContent>(getContentsPath(path, ref)));
}

type FolderContent = ContentEntry[] | FileContent;

async function readFolder(request: Promise<FolderContent>): Promise<ContentEntry[]> {
  const content = await getOrNull(request, [404]);
  return Array.isArray(content) ? content : [];
}

export async function fetchFolder(path: string, ref: string | null): Promise<ContentEntry[]> {
  return readFolder(api.get<FolderContent>(getContentsPath(path, ref)));
}

export async function fetchLiveFolder(path: string, ref: string): Promise<ContentEntry[]> {
  return readFolder(api.getLive<FolderContent>(getContentsPath(path, ref)));
}

export function saveTextFile(saved: SavedText) {
  return api.put(getContentsPath(saved.path, null, saved.repositoryApiUrl), {
    message: saved.message,
    content: makeBase64Text(saved.text),
    // undefined 인 값은 보내는 JSON 에서 빠진다
    sha: saved.sha ?? undefined,
    branch: saved.branch ?? undefined,
  });
}
