import { getOrNull } from "@/lib/api-error";
import { api } from "@/lib/api-client";
import { REPOSITORY } from "@/config/dashboard";
import { readBase64Text, makeBase64Text } from "@/utils/base64";
import type { ContentEntry, FileContent, GitBlob } from "@/types/github";

export interface TextFile {
  text: string;
  sha: string;
}

export const NO_FILE: TextFile = { text: "", sha: "" };

export interface SavedText {
  path: string;
  text: string;
  sha: string;
  message: string;
  branch?: string;
  repositoryApiUrl?: string;
}

export function encodePath(path: string): string {
  return path.split("/").map(encodeURIComponent).join("/");
}

export function getContentsPath(path: string, ref: string = "", repositoryApiUrl: string = ""): string {
  const query: string = ref === "" ? "" : `?ref=${encodeURIComponent(ref)}`;
  return `${repositoryApiUrl}/contents/${encodePath(path)}${query}`;
}

export function getGitHubFileUrl(ref: string, path: string): string {
  return `https://github.com/${REPOSITORY}/blob/${encodePath(ref)}/${encodePath(path)}`;
}

// 예: logo.png
const BINARY_PATTERN: RegExp = /\.(png|jpe?g|gif|webp|ico|bmp|pdf|zip|gz|tar|woff2?|ttf|otf|eot|mp3|mp4|mov|webm|wasm|jar)$/i;

export function isBinaryPath(path: string): boolean {
  return BINARY_PATTERN.test(path);
}

// JSON 으로 받으면 1MB 가 넘는 파일은 내용이 비어 오므로 원문으로 받는다
export const RAW_MEDIA_TYPE: string = "application/vnd.github.raw";

// 글로 받으면 브라우저가 UTF-8 이 아닌 글자를 바꾸고 BOM 을 떼서, 고쳐 올릴 때 파일이 망가진다
export async function getFileBytes(path: string, ref: string): Promise<Uint8Array> {
  const blob: Blob = await api.getBlob(getContentsPath(path, ref), RAW_MEDIA_TYPE);
  return new Uint8Array(await blob.arrayBuffer());
}

export function getRawText(path: string, ref: string): Promise<string> {
  return api.getText(getContentsPath(path, ref), RAW_MEDIA_TYPE);
}

// GitHub 는 1MB 를 넘는 파일의 content 를 비워 보내고, 내용은 blob 으로만 준다
export function isContentMissing({ content, size }: FileContent): boolean {
  return content === "" && size !== 0;
}

async function readTextFile(request: Promise<FileContent>): Promise<TextFile | null> {
  const file: FileContent | null = await getOrNull(request, [404]);
  if (file === null) {
    return null;
  }
  if (isContentMissing(file)) {
    const blob: GitBlob = await api.get<GitBlob>(file.git_url);
    return { text: readBase64Text(blob.content), sha: file.sha };
  }
  return { text: readBase64Text(file.content), sha: file.sha };
}

export async function getTextFile(path: string, ref: string = "", repositoryApiUrl: string = ""): Promise<TextFile | null> {
  return readTextFile(api.get<FileContent>(getContentsPath(path, ref, repositoryApiUrl)));
}

export async function getLiveTextFile(path: string, ref: string): Promise<TextFile | null> {
  return readTextFile(api.getLive<FileContent>(getContentsPath(path, ref)));
}

type FolderContent = ContentEntry[] | FileContent;

async function readFolder(request: Promise<FolderContent>): Promise<ContentEntry[]> {
  const content: FolderContent | null = await getOrNull(request, [404]);
  return Array.isArray(content) ? content : [];
}

export async function getFolderEntries(path: string, ref: string = ""): Promise<ContentEntry[]> {
  return readFolder(api.get<FolderContent>(getContentsPath(path, ref)));
}

export async function getLiveFolderEntries(path: string, ref: string): Promise<ContentEntry[]> {
  return readFolder(api.getLive<FolderContent>(getContentsPath(path, ref)));
}

export function saveTextFile(saved: SavedText): Promise<void> {
  const data: Record<string, string> = {
    message: saved.message,
    content: makeBase64Text(saved.text),
  };
  if (saved.sha !== "") {
    data.sha = saved.sha;
  }
  if (saved.branch !== undefined) {
    data.branch = saved.branch;
  }
  return api.put(getContentsPath(saved.path, "", saved.repositoryApiUrl), data);
}
