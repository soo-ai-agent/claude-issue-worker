// 아직 커밋으로 올리지 않은 수정(draft)을 다루는 계산
import { findIssueNumber } from "@/config/dashboard";
import { getWritingKey } from "@/lib/storage";
import type { TreeEntry } from "@/types/shared";

export interface Draft {
  text: string;
  // 고치기 시작했을 때 그 파일의 내용 번호. 달라졌으면 그 사이 누가 그 파일을 고친 것이다
  blobSha: string;
}

export interface DraftSet {
  // 고치기 시작했을 때의 커밋
  base: string;
  files: Record<string, Draft>;
  // 이 화면에서 마지막으로 올린 커밋
  committed: string | null;
}

export const EMPTY_DRAFTS: DraftSet = { base: "", files: {}, committed: null };

export function getDraftPaths(set: DraftSet): string[] {
  return Object.keys(set.files).toSorted();
}

// 열쇠의 모양을 바꾸면 브라우저에 저장해 둔 수정을 찾지 못한다
export function getDraftKey(repository: string, branch: string): string {
  const issueNumber = findIssueNumber(branch);
  const name = issueNumber === null ? `branch:${branch}` : String(issueNumber);
  return getWritingKey(repository, name);
}

// 「새 이슈」 화면에서 쓰던 글의 열쇠. 아직 한 마디도 보내지 않은 새 대화는 threadId 가 null 이다
export function getIssueDraftKey(repository: string, threadId: string | null): string {
  const name = threadId === null ? "new" : `thread:${threadId}`;
  return getWritingKey(repository, `new-issue:${name}`);
}

// 토큰을 지울 때 이 저장소의 쓰던 글을 모두 찾는 데 쓴다. 이름이 빈 열쇠가 이 저장소 열쇠의 머리다
export function isRepositoryDraftKey(repository: string, key: string): boolean {
  return key.startsWith(getWritingKey(repository, ""));
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isDraft(value: unknown): value is Draft {
  return isObject(value) && typeof value.text === "string" && typeof value.blobSha === "string";
}

// 브라우저에 저장한 글을 읽는다. 모양이 하나라도 다르면 모두 버린다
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
  const committed = typeof value.committed === "string" ? value.committed : null;
  return { base: value.base, files, committed };
}

export interface FileSource {
  text: string;
  // 여기서 고쳐 올리면 파일이 망가지는 까닭. 고쳐도 되면 null 이다
  editBlock: string | null;
}

// 파일 맨 앞에 붙는, 눈에 보이지 않는 표시
const BOM = [0xef, 0xbb, 0xbf];
// 옛 맥의 줄 끝. "\n" 이 뒤따르지 않는 "\r" 이다. 예: "a\rb"
const OLD_MAC_LINE_END = /\r(?!\n)/;
// 유닉스의 줄 끝. 앞에 "\r" 이 없는 "\n" 이다. 예: "a\nb"
const UNIX_LINE_END = /(^|[^\r])\n/;

export function hasOldMacLineEnd(text: string): boolean {
  return OLD_MAC_LINE_END.test(text);
}

export function readFileSource(bytes: Uint8Array): FileSource {
  const text = new TextDecoder("utf-8").decode(bytes);
  return { text, editBlock: findEditBlockByBytes(bytes, text) };
}

function findEditBlockByBytes(bytes: Uint8Array, text: string): string | null {
  if (text.includes("\0")) {
    return "글이 아닌 파일이에요.";
  }
  if (!isUtf8(bytes)) {
    return "글자를 저장한 방식이 UTF-8 이 아니에요(예: EUC-KR). 여기서 고쳐 올리면 한글 같은 글자가 깨져요.";
  }
  if (BOM.every((byte, index) => bytes[index] === byte)) {
    return "파일 맨 앞에 눈에 보이지 않는 표시(BOM)가 있어요. 여기서 고쳐 올리면 그 표시가 빠져요.";
  }
  const hasMixedLineEnds = text.includes("\r\n") && UNIX_LINE_END.test(text);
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

const NORMAL_FILE_MODE = "100644";
const RUNNABLE_FILE_MODE = "100755";

export function findEditBlockByMode(mode: string | undefined): string | null {
  if (mode === NORMAL_FILE_MODE || mode === RUNNABLE_FILE_MODE) {
    return null;
  }
  return "다른 파일을 가리키는 바로 가기(심볼릭 링크)라 여기서 고치면 깨져요.";
}

export function findEditBlock(
  mode: string | undefined,
  source: FileSource | undefined,
): string | null {
  return findEditBlockByMode(mode) ?? source?.editBlock ?? null;
}

// 편집 칸은 줄 끝을 "\n" 으로만 다룬다
export function makeEditorText(original: string): string {
  return original.replace(/\r\n?/g, "\n");
}

// 올릴 때는 줄 끝을 원본과 같게 되돌린다
export function makeFileText(text: string, original: string): string {
  return original.includes("\r\n") ? text.replaceAll("\n", "\r\n") : text;
}

export function updateDraft(
  set: DraftSet,
  path: string,
  text: string,
  original: string,
  blobSha: string,
  base: string,
): DraftSet {
  const others = removeDrafts(set, [path]);
  // 고친 글이 원본과 같아졌으면 수정이 없는 것이다
  if (text === makeEditorText(original)) {
    return others;
  }
  const isFirstDraft = Object.keys(set.files).length === 0;
  const oldDraft: Draft | undefined = set.files[path];
  const newDraft = { text, blobSha: oldDraft?.blobSha ?? blobSha };
  return {
    ...set,
    base: isFirstDraft ? base : set.base,
    files: { ...others.files, [path]: newDraft },
  };
}

function filterDrafts(set: DraftSet, isKept: (path: string, draft: Draft) => boolean): DraftSet {
  const kept = Object.entries(set.files).filter(([path, draft]) => isKept(path, draft));
  return { ...set, files: Object.fromEntries(kept) };
}

export function removeDrafts(set: DraftSet, paths: string[]): DraftSet {
  return filterDrafts(set, (path) => !paths.includes(path));
}

// 올리는 사이 더 고친 글이 사라지지 않게, 올린 글과 같은 수정만 지운다
export function removeUploadedDrafts(set: DraftSet, uploaded: Record<string, Draft>): DraftSet {
  return filterDrafts(set, (path, draft) => uploaded[path]?.text !== draft.text);
}

function findBlobSha(entries: TreeEntry[], path: string): string | undefined {
  return entries.find((entry) => entry.path === path)?.sha;
}

// 고치기 시작한 뒤에 다른 커밋이 고쳤거나 지운 파일
export function getConflictPaths(set: DraftSet, entries: TreeEntry[]): string[] {
  const paths = Object.keys(set.files);
  return paths.filter((path) => findBlobSha(entries, path) !== set.files[path].blobSha);
}

// 내 수정을 새 커밋 위의 수정으로 옮긴다. 새 커밋에서 지워진 파일의 수정은 버린다
export function moveDraftsToBase(set: DraftSet, entries: TreeEntry[], base: string): DraftSet {
  const files: Record<string, Draft> = {};
  for (const [path, draft] of Object.entries(set.files)) {
    const blobSha = findBlobSha(entries, path);
    if (blobSha !== undefined) {
      files[path] = { text: draft.text, blobSha };
    }
  }
  return { ...set, base, files };
}

export function makeCommitMessage(type: string, title: string, description: string): string {
  const oneLineTitle = title.replace(/\s+/g, " ").trim();
  const subject = `${type}:${oneLineTitle}`;
  const body = description.trim();
  return body === "" ? subject : `${subject}\n\n${body}`;
}

// 탭으로 시작하는 줄이 하나라도 있으면 탭으로 들여 쓴다
export function getIndent(text: string): string {
  return /^\t/m.test(text) ? "\t" : "  ";
}
