import { findIssueNumber } from "@/config/dashboard";
import type { TreeEntry } from "@/types/tree-entry";

export interface Draft {
  readonly text: string;
  readonly blobSha: string;
}

export interface DraftSet {
  readonly base: string;
  readonly files: Readonly<Record<string, Draft>>;
  readonly committed: string | null;
}

export function getDraftPaths(set: DraftSet): string[] {
  return Object.keys(set.files).toSorted();
}

export const EMPTY_DRAFTS: DraftSet = { base: "", files: {}, committed: null };

// 열쇠의 모양을 바꾸면 브라우저에 저장해 둔 수정을 찾지 못한다
export function getDraftKey(repository: string, branch: string): string {
  return `claude-dashboard:drafts:${repository}:${findIssueNumber(branch) ?? `branch:${branch}`}`;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readDraft(value: unknown): Draft | null {
  if (!isObject(value) || typeof value.text !== "string" || typeof value.blobSha !== "string") {
    return null;
  }
  return { text: value.text, blobSha: value.blobSha };
}

export function parseDraftSet(text: string | null): DraftSet {
  try {
    const value: unknown = JSON.parse(text ?? "null");
    if (!isObject(value)) {
      return EMPTY_DRAFTS;
    }
    const { base, files, committed }: Record<string, unknown> = value;
    if (typeof base !== "string" || !isObject(files)) {
      return EMPTY_DRAFTS;
    }
    const drafts: Record<string, Draft> = {};
    for (const [path, stored] of Object.entries(files)) {
      const draft: Draft | null = readDraft(stored);
      if (draft === null) {
        return EMPTY_DRAFTS;
      }
      drafts[path] = draft;
    }
    return { base: base, files: drafts, committed: typeof committed === "string" ? committed : null };
  } catch {
    return EMPTY_DRAFTS;
  }
}

export interface FileSource {
  readonly text: string;
  readonly editBlock: string | null;
}

const BOM: readonly number[] = [0xef, 0xbb, 0xbf];
const OLD_MAC_LINE_END: RegExp = /\r(?!\n)/;
const UNIX_LINE_END: RegExp = /(^|[^\r])\n/;

export function hasOldMacLineEnd(text: string): boolean {
  return OLD_MAC_LINE_END.test(text);
}

export function readFileSource(bytes: Uint8Array): FileSource {
  const text: string = new TextDecoder("utf-8").decode(bytes);
  return { text: text, editBlock: findEditBlockByBytes(bytes, text) };
}

function findEditBlockByBytes(bytes: Uint8Array, text: string): string | null {
  if (text.includes("\0")) {
    return "글이 아닌 파일이에요.";
  }
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return "글자를 저장한 방식이 UTF-8 이 아니에요(예: EUC-KR). 여기서 고쳐 올리면 한글 같은 글자가 깨져요.";
  }
  if (BOM.every((byte: number, index: number): boolean => bytes[index] === byte)) {
    return "파일 맨 앞에 눈에 보이지 않는 표시(BOM)가 있어요. 여기서 고쳐 올리면 그 표시가 빠져요.";
  }
  if (hasOldMacLineEnd(text) || (text.includes("\r\n") && UNIX_LINE_END.test(text))) {
    return "줄 끝을 나타내는 방식이 섞여 있어요. 여기서 고쳐 올리면 고치지 않은 줄까지 바뀐 것으로 올라가요.";
  }
  return null;
}

const NORMAL_FILE_MODE: string = "100644";
const RUNNABLE_FILE_MODE: string = "100755";

export function findEditBlockByMode(mode: string | undefined): string | null {
  return mode === NORMAL_FILE_MODE || mode === RUNNABLE_FILE_MODE ? null : "다른 파일을 가리키는 바로 가기(심볼릭 링크)라 여기서 고치면 깨져요.";
}

export function findEditBlock(mode: string | undefined, source: FileSource | undefined): string | null {
  return findEditBlockByMode(mode) ?? source?.editBlock ?? null;
}

export function makeEditorText(original: string): string {
  return original.replace(/\r\n?/g, "\n");
}

export function makeFileText(text: string, original: string): string {
  return original.includes("\r\n") ? text.replace(/\n/g, "\r\n") : text;
}

export function updateDraft(set: DraftSet, path: string, text: string, original: string, blobSha: string, base: string): DraftSet {
  const { [path]: old, ...rest } = set.files;
  if (text === makeEditorText(original)) {
    return { ...set, files: rest };
  }
  return {
    ...set,
    base: Object.keys(set.files).length === 0 ? base : set.base,
    files: { ...rest, [path]: { text: text, blobSha: old?.blobSha ?? blobSha } },
  };
}

function filterDrafts(set: DraftSet, isKept: (path: string, draft: Draft) => boolean): DraftSet {
  const kept: [string, Draft][] = Object.entries(set.files).filter(([path, draft]: [string, Draft]): boolean => isKept(path, draft));
  return { ...set, files: Object.fromEntries(kept) };
}

// 올리는 사이 더 고친 글이 사라지지 않게, 올린 글과 같은 수정만 지운다
export function removeUploadedDrafts(set: DraftSet, uploaded: Readonly<Record<string, Draft>>): DraftSet {
  return filterDrafts(set, (path: string, draft: Draft): boolean => uploaded[path]?.text !== draft.text);
}

export function isRepositoryDraftKey(repository: string, key: string): boolean {
  return key.startsWith(`claude-dashboard:drafts:${repository}:`);
}

export function removeDrafts(set: DraftSet, paths: readonly string[]): DraftSet {
  return filterDrafts(set, (path: string): boolean => !paths.includes(path));
}

function makeShaByPath(entries: readonly TreeEntry[]): Map<string, string | undefined> {
  return new Map(entries.map((entry: TreeEntry): [string, string | undefined] => [entry.path, entry.sha]));
}

export function getConflictPaths(set: DraftSet, entries: readonly TreeEntry[]): string[] {
  const shaByPath: Map<string, string | undefined> = makeShaByPath(entries);
  return Object.entries(set.files)
    .filter(([path, draft]: [string, Draft]): boolean => shaByPath.get(path) !== draft.blobSha)
    .map(([path]: [string, Draft]): string => path);
}

export function moveDraftsToBase(set: DraftSet, entries: readonly TreeEntry[], base: string): DraftSet {
  const shaByPath: Map<string, string | undefined> = makeShaByPath(entries);
  const files: Record<string, Draft> = {};
  for (const [path, draft] of Object.entries(set.files)) {
    const sha: string | undefined = shaByPath.get(path);
    if (sha !== undefined) {
      files[path] = { text: draft.text, blobSha: sha };
    }
  }
  return { ...set, base: base, files: files };
}

export const COMMIT_TITLE_MAX: number = 72;

export function makeCommitMessage(type: string, title: string, description: string): string {
  const subject: string = `${type}:${title.replace(/\s+/g, " ").trim()}`;
  const body: string = description.trim();
  return body === "" ? subject : `${subject}\n\n${body}`;
}

export function getIndent(text: string): string {
  return /^\t/m.test(text) ? "\t" : "  ";
}
