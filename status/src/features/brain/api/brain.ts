import type { GitBlob, Repository } from "@/types/github";
import type { CodeTree, TreeEntry } from "@/types/shared";
import { BRAIN_FOLDER } from "@/config/engine";
import { getOrNull } from "@/lib/api-error";
import { api } from "@/lib/api-client";
import { getTreeAt } from "@/lib/github/branch";
import { getRepository } from "@/lib/github/repository";
import { MARKDOWN_EXTENSION, parseNote } from "@/features/brain/utils/note";
import { readBase64Text } from "@/utils/base64";
import type { BrainFolder, BrainNote } from "@/features/brain/types";

const MAX_NOTES: number = 300;
const PARALLEL_READS: number = 10;

export async function getBrainFolder(): Promise<BrainFolder> {
  const repository: Repository = await getRepository();
  const entries: TreeEntry[] = await getEntries(repository.default_branch);
  const noteEntries: TreeEntry[] = entries.filter((entry: TreeEntry): boolean => entry.type === "blob");
  return {
    branch: repository.default_branch,
    entries,
    notePaths: noteEntries.map((entry: TreeEntry): string => entry.path),
    notes: await getNotes(noteEntries.slice(0, MAX_NOTES)),
  };
}

async function getEntries(branch: string): Promise<TreeEntry[]> {
  // 커밋이 하나도 없는 저장소의 파일 목록을 물으면 GitHub 은 404 나 409 로 답한다
  const found: CodeTree | null = await getOrNull(getTreeAt(branch), [404, 409]);
  if (found === null) {
    return [];
  }
  return found.tree.filter(isNoteOrFolder);
}

function isNoteOrFolder(entry: TreeEntry): boolean {
  const isInBrain: boolean = entry.path.startsWith(`${BRAIN_FOLDER}/`);
  const isHidden: boolean = entry.path.split("/").some((name: string): boolean => name.startsWith("."));
  if (!isInBrain || isHidden) {
    return false;
  }
  const isFolder: boolean = entry.type === "tree";
  const isNote: boolean = entry.type === "blob" && MARKDOWN_EXTENSION.test(entry.path);
  return isFolder || isNote;
}

async function getNotes(entries: readonly TreeEntry[]): Promise<BrainNote[]> {
  const notes: BrainNote[] = [];
  for (let start: number = 0; start < entries.length; start += PARALLEL_READS) {
    const group: TreeEntry[] = entries.slice(start, start + PARALLEL_READS);
    const groupNotes: BrainNote[] = await Promise.all(group.map(getNote));
    notes.push(...groupNotes);
  }
  return notes;
}

async function getNote(entry: TreeEntry): Promise<BrainNote> {
  const text: string = await getText(entry.sha);
  return parseNote({ path: entry.path, text });
}

const textBySha: Map<string, string> = new Map<string, string>();

async function getText(sha: string): Promise<string> {
  const savedText: string | undefined = textBySha.get(sha);
  if (savedText !== undefined) {
    return savedText;
  }
  const blob: GitBlob = await api.get<GitBlob>(`/git/blobs/${encodeURIComponent(sha)}`);
  const text: string = readBase64Text(blob.content);
  textBySha.set(sha, text);
  return text;
}
