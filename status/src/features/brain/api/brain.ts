// GitHub 의 작업 저장소에서 brain/ 폴더에 있는 노트를 읽어 온다
import { BRAIN_FOLDER } from "@/config/engine";
import { getOrNull } from "@/lib/api-error";
import { api } from "@/lib/api-client";
import { fetchRepository } from "@/lib/github/repository";
import { parseNote } from "@/features/brain/utils/note";
import { readBase64Text } from "@/utils/base64";
import type { BrainEntry, BrainFolder, BrainNote } from "@/features/brain/types";

const MAX_NOTES = 300;
const PARALLEL_READS = 10;

export async function fetchBrainFolder(): Promise<BrainFolder> {
  const repository = await fetchRepository();
  const entries = await fetchEntries(repository.default_branch);
  const noteEntries = entries.filter((entry) => entry.type === "blob");
  return {
    branch: repository.default_branch,
    entries,
    notePaths: noteEntries.map((entry) => entry.path),
    notes: await fetchNotes(noteEntries.slice(0, MAX_NOTES)),
  };
}

async function fetchEntries(branch: string): Promise<BrainEntry[]> {
  const branchInUrl = branch.split("/").map(encodeURIComponent).join("/");
  const request = api.get<{ tree: BrainEntry[] }>(`/git/trees/${branchInUrl}?recursive=1`);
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
  const isNote = entry.type === "blob" && /\.md$/i.test(entry.path);
  return isFolder || isNote;
}

async function fetchNotes(entries: BrainEntry[]): Promise<BrainNote[]> {
  const notes: BrainNote[] = [];
  for (let start = 0; start < entries.length; start += PARALLEL_READS) {
    const group = entries.slice(start, start + PARALLEL_READS);
    notes.push(...(await Promise.all(group.map(fetchNote))));
  }
  return notes;
}

async function fetchNote(entry: BrainEntry): Promise<BrainNote> {
  return parseNote({ path: entry.path, text: await fetchText(entry.sha) });
}

// sha 는 파일 내용으로 만든 번호라, 번호가 같으면 전에 받은 글을 그대로 쓴다
const textBySha = new Map<string, string>();

async function fetchText(sha: string): Promise<string> {
  const savedText = textBySha.get(sha);
  if (savedText !== undefined) {
    return savedText;
  }
  const file = await api.get<{ content: string }>(`/git/blobs/${encodeURIComponent(sha)}`);
  const text = readBase64Text(file.content);
  textBySha.set(sha, text);
  return text;
}
