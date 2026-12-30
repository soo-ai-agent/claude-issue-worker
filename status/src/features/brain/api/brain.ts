import { BRAIN_FOLDER } from "@/config/engine";
import { getOrNull } from "@/lib/api-error";
import { api } from "@/lib/api-client";
import { encodePath } from "@/lib/github/contents";
import { getRepository } from "@/lib/github/repository";
import { MARKDOWN_EXTENSION, parseNote } from "@/features/brain/utils/note";
import { readBase64Text } from "@/utils/base64";
import type { BrainEntry, BrainFolder, BrainNote } from "@/features/brain/types";

const MAX_NOTES = 300;
const PARALLEL_READS = 10;

export async function getBrainFolder(): Promise<BrainFolder> {
  const repository = await getRepository();
  const entries = await getEntries(repository.default_branch);
  const noteEntries = entries.filter((entry) => entry.type === "blob");
  return {
    branch: repository.default_branch,
    entries,
    notePaths: noteEntries.map((entry) => entry.path),
    notes: await getNotes(noteEntries.slice(0, MAX_NOTES)),
  };
}

async function getEntries(branch: string): Promise<BrainEntry[]> {
  const request = api.get<{ tree: BrainEntry[] }>(`/git/trees/${encodePath(branch)}?recursive=1`);
  // 커밋이 하나도 없는 저장소의 파일 목록을 물으면 GitHub 은 404 나 409 로 답한다
  const answer = await getOrNull(request, [404, 409]);
  if (answer === null) {
    return [];
  }
  return answer.tree.filter(isNoteOrFolder);
}

function isNoteOrFolder(entry: BrainEntry): boolean {
  const isInBrain = entry.path.startsWith(`${BRAIN_FOLDER}/`);
  const isHidden = entry.path.split("/").some((name) => name.startsWith("."));
  if (!isInBrain || isHidden) {
    return false;
  }
  const isFolder = entry.type === "tree";
  const isNote = entry.type === "blob" && MARKDOWN_EXTENSION.test(entry.path);
  return isFolder || isNote;
}

async function getNotes(entries: BrainEntry[]): Promise<BrainNote[]> {
  const notes: BrainNote[] = [];
  for (let start = 0; start < entries.length; start += PARALLEL_READS) {
    const group = entries.slice(start, start + PARALLEL_READS);
    const groupNotes = await Promise.all(group.map(getNote));
    notes.push(...groupNotes);
  }
  return notes;
}

async function getNote(entry: BrainEntry): Promise<BrainNote> {
  const text = await getText(entry.sha);
  return parseNote({ path: entry.path, text });
}

const textBySha = new Map<string, string>();

async function getText(sha: string): Promise<string> {
  const savedText = textBySha.get(sha);
  if (savedText !== undefined) {
    return savedText;
  }
  const file = await api.get<{ content: string }>(`/git/blobs/${encodeURIComponent(sha)}`);
  const text = readBase64Text(file.content);
  textBySha.set(sha, text);
  return text;
}
