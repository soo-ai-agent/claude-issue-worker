import { issueNumberOfBranch } from "@/config/dashboard";
import type { TreeEntry } from "@/types/tree-entry";

/** 고치는 중인 파일 하나입니다. */
export interface Draft {
  // 고친 글. 줄 끝은 늘 \n 이에요(편집 칸이 그렇게 돌려줘요)
  readonly text: string;
  // 고치기 시작할 때 그 파일의 내용 번호(git blob sha). 그 뒤 누가 이 파일을 고쳤는지 이것으로 알아요
  readonly blobSha: string;
}

/** 브랜치 하나에서 아직 커밋하지 않은 수정입니다. 브라우저 저장소에 이 모양 그대로 둬요. */
export interface DraftSet {
  // 고치기 시작할 때 본 커밋. 지금 보는 커밋과 다르면 그 사이 코드가 바뀐 거예요
  readonly base: string;
  readonly files: Readonly<Record<string, Draft>>;
  // 이 화면에서 마지막으로 올린 커밋. 아직 테스트와 리뷰를 거치지 않았다고 알리는 데 써요
  readonly committed: string | null;
}

/** 아직 올리지 않은 수정이 있는 파일의 경로입니다. 이름 순서예요. */
export function draftPathsOf(set: DraftSet): string[] {
  return Object.keys(set.files).toSorted();
}

export const EMPTY_DRAFTS: DraftSet = { base: "", files: {}, committed: null };

/**
 * 브라우저 저장소의 열쇠입니다. 저장소와 브랜치마다 따로 둬요.
 * 이슈의 작업 브랜치(claude/issue-N)는 예전처럼 이슈 번호로 적어요. 이슈 「코드」 탭에서 고치다 둔 수정이 그대로 이어져요.
 */
export function draftKey(repository: string, branch: string): string {
  return `claude-dashboard:drafts:${repository}:${issueNumberOfBranch(branch) ?? `branch:${branch}`}`;
}

/** 저장해 둔 글을 읽습니다. 없거나 모양이 다르면 빈 묶음이에요. 저장소는 다른 탭이나 확장 프로그램도 쓸 수 있어 모양을 믿지 않아요. */
export function parseDraftSet(text: string | null): DraftSet {
  try {
    const value: unknown = JSON.parse(text ?? "null");
    if (typeof value !== "object" || value === null) {
      return EMPTY_DRAFTS;
    }
    const { base, files, committed } = value as Record<string, unknown>;
    if (typeof base !== "string" || typeof files !== "object" || files === null || Array.isArray(files)) {
      return EMPTY_DRAFTS;
    }
    const drafts: Record<string, Draft> = {};
    for (const [path, draft] of Object.entries(files as Record<string, unknown>)) {
      const { text: draftText, blobSha } = (typeof draft === "object" && draft !== null ? draft : {}) as Record<string, unknown>;
      if (typeof draftText !== "string" || typeof blobSha !== "string") {
        return EMPTY_DRAFTS;
      }
      drafts[path] = { text: draftText, blobSha: blobSha };
    }
    return { base: base, files: drafts, committed: typeof committed === "string" ? committed : null };
  } catch {
    return EMPTY_DRAFTS;
  }
}

/** 파일의 원문과, 여기서 고쳐도 되는지입니다. */
export interface FileSource {
  readonly text: string;
  // 여기서 고쳐 올리면 파일이 망가지는 까닭. 고쳐도 되면 null
  readonly editBlock: string | null;
}

const BOM: readonly number[] = [0xef, 0xbb, 0xbf];

/**
 * 받은 바이트를 글로 풀고, 편집 칸을 거쳐 올려도 한 글자도 다르지 않게 되돌릴 수 있는 파일인지 봅니다.
 * 편집 칸은 글을 UTF-8 로, 줄 끝을 \n 하나로 다뤄요. 그렇게 되돌릴 수 없는 파일은 고친 곳 말고도 조용히 바뀌므로 막아요.
 *
 * @param bytes - 파일의 원문 바이트.
 * @returns 화면에 보여 줄 글(깨진 바이트는 � 로 보여요)과 고칠 수 없는 까닭.
 */
export function decodeSource(bytes: Uint8Array): FileSource {
  const text: string = new TextDecoder("utf-8").decode(bytes);
  return { text: text, editBlock: editBlockOfBytes(bytes, text) };
}

function editBlockOfBytes(bytes: Uint8Array, text: string): string | null {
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
  // 줄 끝이 한 가지(모두 \n 이거나 모두 \r\n)일 때만 그대로 되돌릴 수 있다
  if (/\r(?!\n)/.test(text) || (text.includes("\r\n") && /(^|[^\r])\n/.test(text))) {
    return "줄 끝을 나타내는 방식이 섞여 있어요. 여기서 고쳐 올리면 고치지 않은 줄까지 바뀐 것으로 올라가요.";
  }
  return null;
}

/** 보통 파일(100644)과 실행 파일(100755)만 고칩니다. 바로 가기(심볼릭 링크, 120000)는 내용이 「가리키는 경로」라 글로 고치면 깨져요. */
export function editBlockOfMode(mode: string | undefined): string | null {
  return mode === "100644" || mode === "100755" ? null : "다른 파일을 가리키는 바로 가기(심볼릭 링크)라 여기서 고치면 깨져요.";
}

/** 편집 칸과 견줄 수 있게 줄 끝을 \n 으로 맞춥니다. */
export function toEditorText(original: string): string {
  return original.replace(/\r\n?/g, "\n");
}

/** 커밋할 글입니다. 원본이 윈도우 줄 끝(\r\n)을 쓰면 그대로 되돌려, 줄 끝만 바뀐 커밋이 되지 않게 해요. */
export function toFileText(text: string, original: string): string {
  return original.includes("\r\n") ? text.replace(/\n/g, "\r\n") : text;
}

/** 파일 하나의 수정을 넣거나(원본과 같아지면) 뺍니다. 첫 수정이면 지금 커밋을 기준으로 적어요. */
export function withDraft(set: DraftSet, path: string, text: string, original: string, blobSha: string, base: string): DraftSet {
  const { [path]: old, ...rest } = set.files;
  if (text === toEditorText(original)) {
    return { ...set, files: rest };
  }
  return {
    ...set,
    base: Object.keys(set.files).length === 0 ? base : set.base,
    files: { ...rest, [path]: { text: text, blobSha: old?.blobSha ?? blobSha } },
  };
}

/**
 * 올린 파일의 수정을 비웁니다. 올린 글과 지금 수정이 같은 파일만 비워요.
 * 올리는 사이에 더 고친 파일은 남겨, 그 글이 조용히 사라지지 않게 해요.
 *
 * @param set - 지금 수정.
 * @param uploaded - 커밋에 실어 보낸 수정.
 */
export function withoutUploaded(set: DraftSet, uploaded: Readonly<Record<string, Draft>>): DraftSet {
  return { ...set, files: Object.fromEntries(Object.entries(set.files).filter(([path, draft]: [string, Draft]): boolean => uploaded[path]?.text !== draft.text)) };
}

/** 이 저장소의 수정을 담은 열쇠인지 봅니다. 토큰을 지울 때 함께 지우는 데 써요. */
export function isDraftKeyOf(repository: string, key: string): boolean {
  return key.startsWith(`claude-dashboard:drafts:${repository}:`);
}

/** 고른 파일들의 수정을 버립니다. */
export function withoutDrafts(set: DraftSet, paths: readonly string[]): DraftSet {
  return { ...set, files: Object.fromEntries(Object.entries(set.files).filter(([path]: [string, Draft]): boolean => !paths.includes(path))) };
}

/**
 * 고치기 시작한 뒤 다른 커밋이 고쳤거나 지운 파일입니다. 이대로 올리면 그 변경을 덮어써요.
 *
 * @param set - 내 수정.
 * @param entries - 지금 커밋의 파일 목록.
 */
export function conflictsOf(set: DraftSet, entries: readonly TreeEntry[]): string[] {
  const shaOf: Map<string, string | undefined> = new Map(entries.map((entry: TreeEntry): [string, string | undefined] => [entry.path, entry.sha]));
  return Object.entries(set.files)
    .filter(([path, draft]: [string, Draft]): boolean => shaOf.get(path) !== draft.blobSha)
    .map(([path]: [string, Draft]): string => path);
}

/** 부딪힌 파일을 「지금 코드 위에 내 수정을 올린다」로 받아들입니다. 지워진 파일의 수정은 버려요. */
export function rebased(set: DraftSet, entries: readonly TreeEntry[], base: string): DraftSet {
  const shaOf: Map<string, string | undefined> = new Map(entries.map((entry: TreeEntry): [string, string | undefined] => [entry.path, entry.sha]));
  const files: Record<string, Draft> = {};
  for (const [path, draft] of Object.entries(set.files)) {
    const sha: string | undefined = shaOf.get(path);
    if (sha !== undefined) {
      files[path] = { text: draft.text, blobSha: sha };
    }
  }
  return { ...set, base: base, files: files };
}

// 커밋 제목의 한도. git 이 권하는 한 줄 길이에 맞춘다
export const COMMIT_TITLE_MAX: number = 72;

/** 이 저장소의 커밋 규칙(<type>:<제목>, 콜론 뒤 공백 없음)에 맞춘 커밋 메시지입니다. 설명이 있으면 빈 줄 뒤에 붙여요. */
export function commitMessageOf(type: string, title: string, description: string): string {
  const subject: string = `${type}:${title.replace(/\s+/g, " ").trim()}`;
  const body: string = description.trim();
  return body === "" ? subject : `${subject}\n\n${body}`;
}

/** Tab 을 눌렀을 때 넣을 들여쓰기입니다. 파일이 탭으로 들여 쓰면 탭, 아니면 빈칸 둘이에요. */
export function indentOf(text: string): string {
  return /^\t/m.test(text) ? "\t" : "  ";
}
