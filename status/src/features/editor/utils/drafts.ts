import { findIssueNumber } from "@/config/dashboard";
import { getWritingKey } from "@/lib/storage";
import type { TreeEntry } from "@/types/shared";

export interface Draft {
  text: string;
  blobSha: string;
}

export interface DraftSet {
  base: string;
  files: Record<string, Draft>;
  committed: string;
}

export const EMPTY_DRAFTS: DraftSet = { base: "", files: {}, committed: "" };

export function getDraftPaths(set: DraftSet): string[] {
  return Object.keys(set.files).toSorted();
}

// 열쇠의 모양을 바꾸면 브라우저에 저장해 둔 수정을 찾지 못한다
export function getDraftKey(repository: string, branch: string): string {
  const issueNumber: number | null = findIssueNumber(branch);
  const name: string = issueNumber === null ? `branch:${branch}` : String(issueNumber);
  return getWritingKey(repository, name);
}

export function getNewIssueDraftKey(repository: string): string {
  return getWritingKey(repository, "new-issue:new");
}

export function getThreadDraftKey(repository: string, threadId: string): string {
  return getWritingKey(repository, `new-issue:thread:${threadId}`);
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

export function parseDraftSet(text: string): DraftSet {
  let value: unknown;
  try {
    value = JSON.parse(text);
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
  const committed: string = typeof value.committed === "string" ? value.committed : "";
  return { base: value.base, files, committed };
}

export function makeDraftSetJson(set: DraftSet): string {
  return JSON.stringify({ ...set, committed: set.committed === "" ? null : set.committed });
}

export function findDraft(set: DraftSet, path: string): Draft | null {
  return Object.hasOwn(set.files, path) ? set.files[path] : null;
}

export interface FileSource {
  text: string;
  editBlock: string;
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

function findEditBlockByBytes(bytes: Uint8Array, text: string): string {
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
  return "";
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

export function findEditBlockByMode(mode: string): string {
  if (mode === NORMAL_FILE_MODE || mode === RUNNABLE_FILE_MODE) {
    return "";
  }
  return "다른 파일을 가리키는 바로 가기(심볼릭 링크)라 여기서 고치면 깨져요.";
}

export function findEditBlock(mode: string, source: FileSource): string {
  return findEditBlockByMode(mode) || source.editBlock;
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
  const newDraft: Draft = { text, blobSha: findDraft(set, path)?.blobSha ?? blobSha };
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

export function removeUploadedDrafts(set: DraftSet, uploaded: Record<string, Draft>): DraftSet {
  return filterDrafts(set, (path: string, draft: Draft): boolean => uploaded[path]?.text !== draft.text);
}

function makeShaByPath(entries: readonly TreeEntry[]): Map<string, string> {
  return new Map(entries.map((entry: TreeEntry): [string, string] => [entry.path, entry.sha]));
}

export function getConflictPaths(set: DraftSet, entries: readonly TreeEntry[]): string[] {
  const shaByPath: Map<string, string> = makeShaByPath(entries);
  const paths: string[] = Object.keys(set.files);
  return paths.filter((path: string): boolean => shaByPath.get(path) !== set.files[path].blobSha);
}

export function moveDraftsToBase(set: DraftSet, entries: readonly TreeEntry[], base: string): DraftSet {
  const shaByPath: Map<string, string> = makeShaByPath(entries);
  const files: Record<string, Draft> = {};
  for (const [path, draft] of Object.entries(set.files)) {
    files[path] = { text: draft.text, blobSha: shaByPath.get(path) ?? draft.blobSha };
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
