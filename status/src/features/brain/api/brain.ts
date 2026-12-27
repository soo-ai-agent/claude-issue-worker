import { queryOptions } from "@tanstack/react-query";

import { BRAIN_FOLDER } from "@/config/engine";
import { ApiError } from "@/lib/api-error";
import { api } from "@/lib/api-client";
import { fetchRepository } from "@/lib/github/repository";
import { fetchFileView } from "@/lib/github/workspace";
import type { BrainEntry } from "@/features/brain/types/brain-entry";
import type { BrainFile } from "@/features/brain/types/brain-file";
import type { BrainVault } from "@/features/brain/types/brain-vault";
import { readBase64Text } from "@/utils/base64";

const MAX_NOTES = 300;
const PARALLEL_READS = 10;

const textBySha = new Map<string, string>();

async function fetchBlobText(sha: string): Promise<string> {
  const cached = textBySha.get(sha);
  if (cached !== undefined) {
    return cached;
  }
  const blob = await api.get<{ content: string }>(`/git/blobs/${encodeURIComponent(sha)}`);
  const text = readBase64Text(blob.content);
  textBySha.set(sha, text);
  return text;
}

function isVaultEntry(entry: BrainEntry): boolean {
  if (!entry.path.startsWith(`${BRAIN_FOLDER}/`)) {
    return false;
  }
  if (entry.path.split("/").some((segment) => segment.startsWith("."))) {
    return false;
  }
  return entry.type === "tree" || (entry.type === "blob" && /\.md$/i.test(entry.path));
}

async function fetchVaultEntries(branch: string): Promise<readonly BrainEntry[]> {
  try {
    const tree = await api.get<{ tree: BrainEntry[] }>(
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
  const repository = await fetchRepository();
  const entries = await fetchVaultEntries(repository.default_branch);
  const notes = entries.filter((entry) => entry.type === "blob");
  const files: BrainFile[] = [];
  const notesToRead = notes.slice(0, MAX_NOTES);
  for (let start = 0; start < notesToRead.length; start += PARALLEL_READS) {
    const batch = notesToRead.slice(start, start + PARALLEL_READS);
    const texts = await Promise.all(batch.map((entry) => fetchBlobText(entry.sha)));
    batch.forEach((entry, index) => {
      files.push({ path: entry.path, text: texts[index] });
    });
  }
  return { branch: repository.default_branch, entries: entries, files: files, noteCount: notes.length };
}

export function vaultOptions() {
  return queryOptions({ queryKey: ["brain-vault"], queryFn: fetchVault });
}

export function noteViewOptions(branch: string, path: string) {
  return queryOptions({ queryKey: ["brain-note", branch, path], queryFn: () => fetchFileView(branch, path) });
}
