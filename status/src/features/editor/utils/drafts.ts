import { findIssueNumber } from "@/config/dashboard";
import { getWritingKey } from "@/lib/storage";
import type { TreeEntry } from "@/types/tree-entry";

export interface Draft {
  text: string;
  blobSha: string;
}

export interface DraftSet {
  base: string;
  files: Record<string, Draft>;
  committed: string | null;
}

export const EMPTY_DRAFTS: DraftSet = { base: "", files: {}, committed: null };

export function getDraftPaths(set: DraftSet): string[] {
  return Object.keys(set.files).toSorted();
}

// 열쇠의 모양을 바꾸면 브라우저에 저장해 둔 수정을 찾지 못한다
export function getDraftKey(repository: string, branch: string): string {
  const issueNumber: number | null = findIssueNumber(branch);
  const name: string = issueNumber === null ? `branch:${branch}` : String(issueNumber);
  return getWritingKey(repository, name);
}

export function getIssueDraftKey(repository: string, threadId: string | null): string {
  const name: string = threadId === null ? "new" : `thread:${threadId}`;
  return getWritingKey(repository, `new-issue:${name}`);
}

export function isRepositoryDraftKey(repository: string, key: string): boolean {
  return key.startsWith(getWritingKey(repository, ""));
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isDraft(value: unknown): value is Draft {
  return isObject(value) && typeof value.text === "string" && typeof value.blobSha === "string";
}

export function parseDraftSet(text: string | null): DraftSet {
  let value: unknown;
  try {
    value = JSON.parse(text ?? "null");
  } catch {
    return EMPTY_DRAFTS;
  }
  if (!isObject(value) || typeof value.base !== "string" || !isObject(value.files)) {
    return EMPTY_DRAFTS;
  }
  const files: Record<string, Draft> = {};
  for (const [path, draft] of Object.entries(value.files)) {
    if (!isDraft(draft)) {
      return EMPTY_DRAFTS;
    }
    files[path] = { text: draft.text, blobSha: draft.blobSha };
  }
  const committed: string | null = typeof value.committed === "string" ? value.committed : null;
  return { base: value.base, files, committed };
}

export interface FileSource {
  text: string;
  editBlock: string | null;
}

const BOM: number[] = [0xef, 0xbb, 0xbf];
// 예: "a\rb"
const OLD_MAC_LINE_END: RegExp = /\r(?!\n)/;
// 예: "a\nb"
const UNIX_LINE_END: RegExp = /(^|[^\r])\n/;

export function hasOldMacLineEnd(text: string): boolean {
  return OLD_MAC_LINE_END.test(text);
}

export function readFileSource(bytes: Uint8Array): FileSource {
  const text: string = new TextDecoder("utf-8").decode(bytes);
  return { text, editBlock: findEditBlockByBytes(bytes, text) };
}

function findEditBlockByBytes(bytes: Uint8Array, text: string): string | null {
  if (text.includes("\0")) {
    return "글이 아닌 파일이에요.";
  }
  if (!isUtf8(bytes)) {
    return "글자를 저장한 방식이 UTF-8 이 아니에요(예: EUC-KR). 여기서 고쳐 올리면 한글 같은 글자가 깨져요.";
  }
  if (BOM.every((byte: number, index: number): boolean => bytes[index] === byte)) {
    return "파일 맨 앞에 눈에 보이지 않는 표시(BOM)가 있어요. 여기서 고쳐 올리면 그 표시가 빠져요.";
  }
  const hasMixedLineEnds: boolean = text.includes("\r\n") && UNIX_LINE_END.test(text);
  if (hasOldMacLineEnd(text) || hasMixedLineEnds) {
    return "줄 끝을 나타내는 방식이 섞여 있어요. 여기서 고쳐 올리면 고치지 않은 줄까지 바뀐 것으로 올라가요.";
  }
  return null;
}

function isUtf8(bytes: Uint8Array): boolean {
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return true;
  } catch {
    return false;
  }
}

const NORMAL_FILE_MODE: string = "100644";
const RUNNABLE_FILE_MODE: string = "100755";

export function findEditBlockByMode(mode: string | undefined): string | null {
  if (mode === NORMAL_FILE_MODE || mode === RUNNABLE_FILE_MODE) {
    return null;
  }
  return "다른 파일을 가리키는 바로 가기(심볼릭 링크)라 여기서 고치면 깨져요.";
}

export function findEditBlock(mode: string | undefined, source: FileSource | undefined): string | null {
  return findEditBlockByMode(mode) ?? source?.editBlock ?? null;
}

// 편집 칸은 줄 끝을 "\n" 으로만 다룬다
export function makeEditorText(original: string): string {
  return original.replace(/\r\n?/g, "\n");
}

export function makeFileText(text: string, original: string): string {
  return original.includes("\r\n") ? text.replaceAll("\n", "\r\n") : text;
}

export function updateDraft(set: DraftSet, path: string, text: string, original: string, blobSha: string, base: string): DraftSet {
  const others: DraftSet = removeDrafts(set, [path]);
  if (text === makeEditorText(original)) {
    return others;
  }
  const isFirstDraft: boolean = Object.keys(set.files).length === 0;
  const oldDraft: Draft | undefined = set.files[path];
  const newDraft = { text, blobSha: oldDraft?.blobSha ?? blobSha };
  return {
    ...set,
    base: isFirstDraft ? base : set.base,
    files: { ...others.files, [path]: newDraft },
  };
}

function filterDrafts(set: DraftSet, isKept: (path: string, draft: Draft) => boolean): DraftSet {
  const kept: [string, Draft][] = Object.entries(set.files).filter(([path, draft]: [string, Draft]): boolean => isKept(path, draft));
  return { ...set, files: Object.fromEntries(kept) };
}

export function removeDrafts(set: DraftSet, paths: readonly string[]): DraftSet {
  return filterDrafts(set, (path: string): boolean => !paths.includes(path));
}

// 올리는 사이 더 고친 글이 사라지지 않게, 올린 글과 같은 수정만 지운다
export function removeUploadedDrafts(set: DraftSet, uploaded: Record<string, Draft>): DraftSet {
  return filterDrafts(set, (path: string, draft: Draft): boolean => uploaded[path]?.text !== draft.text);
}

function findBlobSha(entries: readonly TreeEntry[], path: string): string | undefined {
  return entries.find((entry: TreeEntry): boolean => entry.path === path)?.sha;
}

export function getConflictPaths(set: DraftSet, entries: readonly TreeEntry[]): string[] {
  const paths: string[] = Object.keys(set.files);
  return paths.filter((path: string): boolean => findBlobSha(entries, path) !== set.files[path].blobSha);
}

export function moveDraftsToBase(set: DraftSet, entries: readonly TreeEntry[], base: string): DraftSet {
  const files: Record<string, Draft> = {};
  for (const [path, draft] of Object.entries(set.files)) {
    const blobSha: string = findBlobSha(entries, path) ?? draft.blobSha;
    files[path] = { text: draft.text, blobSha };
  }
  return { ...set, base, files };
}

export function makeCommitMessage(type: string, title: string, description: string): string {
  const oneLineTitle: string = title.replace(/\s+/g, " ").trim();
  const subject: string = `${type}:${oneLineTitle}`;
  const body: string = description.trim();
  return body === "" ? subject : `${subject}\n\n${body}`;
}

export function getIndent(text: string): string {
  const hasTabIndent: boolean = /^\t/m.test(text);
  return hasTabIndent ? "\t" : "  ";
}
