import { queryOptions } from "@tanstack/react-query";

import { BRAIN_FOLDER } from "@/config/engine";
import { ApiError } from "@/lib/api-error";
import { api } from "@/lib/api-client";
import { fetchRepository } from "@/lib/github/repository";
import { fetchFileView } from "@/lib/github/workspace";
import type { BrainEntry } from "@/features/brain/types/brain-entry";
import type { BrainFile } from "@/features/brain/types/brain-file";
import type { BrainVault } from "@/features/brain/types/brain-vault";
import type { Repository } from "@/types/github/repository";
import { decodeBase64Text } from "@/utils/base64";

// 그래프를 그리려면 노트를 모두 읽어야 해서, 요청이 너무 많아지지 않게 끊는다
const MAX_NOTES: number = 300;
const PARALLEL_READS: number = 10;

// blob 은 sha 가 같으면 내용도 같으므로, 다시 읽을 때 바뀐 노트만 받는다
const blobCache: Map<string, string> = new Map();

async function fetchBlobText(sha: string): Promise<string> {
  const cached: string | undefined = blobCache.get(sha);
  if (cached !== undefined) {
    return cached;
  }
  const blob: { content: string } = await api.get<{ content: string }>(`/git/blobs/${encodeURIComponent(sha)}`);
  const text: string = decodeBase64Text(blob.content);
  blobCache.set(sha, text);
  return text;
}

function isVaultEntry(entry: BrainEntry): boolean {
  if (!entry.path.startsWith(`${BRAIN_FOLDER}/`)) {
    return false;
  }
  // .obsidian 같은 숨은 폴더는 Obsidian 설정이라 노트가 아니다
  if (entry.path.split("/").some((segment: string): boolean => segment.startsWith("."))) {
    return false;
  }
  return entry.type === "tree" || (entry.type === "blob" && /\.md$/i.test(entry.path));
}

async function fetchVaultEntries(branch: string): Promise<readonly BrainEntry[]> {
  try {
    const tree: { tree: BrainEntry[] } = await api.get(
      `/git/trees/${branch.split("/").map(encodeURIComponent).join("/")}?recursive=1`,
    );
    return tree.tree.filter(isVaultEntry);
  } catch (error) {
    // 커밋이 하나도 없는 저장소는 404 나 409 로 온다
    if (error instanceof ApiError && (error.status === 404 || error.status === 409)) {
      return [];
    }
    throw error;
  }
}

/** 기본 브랜치의 brain/ 폴더를 git trees 한 번으로 훑고, 노트 내용을 읽습니다. 폴더가 없으면 entries 가 빕니다. */
async function fetchVault(): Promise<BrainVault> {
  const repository: Repository = await fetchRepository();
  const entries: readonly BrainEntry[] = await fetchVaultEntries(repository.default_branch);
  const notes: readonly BrainEntry[] = entries.filter((entry: BrainEntry): boolean => entry.type === "blob");
  const files: BrainFile[] = [];
  const reading: readonly BrainEntry[] = notes.slice(0, MAX_NOTES);
  for (let start: number = 0; start < reading.length; start += PARALLEL_READS) {
    const batch: readonly BrainEntry[] = reading.slice(start, start + PARALLEL_READS);
    const texts: string[] = await Promise.all(batch.map((entry: BrainEntry): Promise<string> => fetchBlobText(entry.sha)));
    batch.forEach((entry: BrainEntry, index: number): void => {
      files.push({ path: entry.path, text: texts[index] });
    });
  }
  return { branch: repository.default_branch, entries: entries, files: files, noteCount: notes.length };
}

/** brain/ 폴더 전체 조회의 옵션입니다. */
export function vaultOptions() {
  return queryOptions({ queryKey: ["brain-vault"], queryFn: fetchVault });
}

/** 노트를 GitHub 이 그린 HTML 로 읽는 조회의 옵션입니다. */
export function noteViewOptions(branch: string, path: string) {
  return queryOptions({ queryKey: ["brain-note", branch, path], queryFn: (): Promise<string> => fetchFileView(branch, path) });
}
