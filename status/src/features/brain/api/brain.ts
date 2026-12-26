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

const MAX_NOTES: number = 300;
const PARALLEL_READS: number = 10;

const textBySha: Map<string, string> = new Map();

async function fetchBlobText(sha: string): Promise<string> {
  const cached: string | undefined = textBySha.get(sha);
  if (cached !== undefined) {
    return cached;
  }
  const blob: { content: string } = await api.get<{ content: string }>(`/git/blobs/${encodeURIComponent(sha)}`);
  const text: string = decodeBase64Text(blob.content);
  textBySha.set(sha, text);
  return text;
}

function isVaultEntry(entry: BrainEntry): boolean {
  if (!entry.path.startsWith(`${BRAIN_FOLDER}/`)) {
    return false;
  }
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
    // 커밋이 하나도 없는 저장소의 트리를 물으면 GitHub 은 404 나 409 로 답한다
    if (error instanceof ApiError && (error.status === 404 || error.status === 409)) {
      return [];
    }
    throw error;
  }
}

async function fetchVault(): Promise<BrainVault> {
  const repository: Repository = await fetchRepository();
  const entries: readonly BrainEntry[] = await fetchVaultEntries(repository.default_branch);
  const notes: readonly BrainEntry[] = entries.filter((entry: BrainEntry): boolean => entry.type === "blob");
  const files: BrainFile[] = [];
  const notesToRead: readonly BrainEntry[] = notes.slice(0, MAX_NOTES);
  for (let start: number = 0; start < notesToRead.length; start += PARALLEL_READS) {
    const batch: readonly BrainEntry[] = notesToRead.slice(start, start + PARALLEL_READS);
    const texts: string[] = await Promise.all(batch.map((entry: BrainEntry): Promise<string> => fetchBlobText(entry.sha)));
    batch.forEach((entry: BrainEntry, index: number): void => {
      files.push({ path: entry.path, text: texts[index] });
    });
  }
  return { branch: repository.default_branch, entries: entries, files: files, noteCount: notes.length };
}

export function vaultOptions() {
  return queryOptions({ queryKey: ["brain-vault"], queryFn: fetchVault });
}

export function noteViewOptions(branch: string, path: string) {
  return queryOptions({ queryKey: ["brain-note", branch, path], queryFn: (): Promise<string> => fetchFileView(branch, path) });
}
