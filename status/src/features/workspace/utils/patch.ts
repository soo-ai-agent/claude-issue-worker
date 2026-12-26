import type { ChangedFile } from "@/types/changed-file";

/** patch 의 줄 하나입니다. id 는 줄의 차례라 같은 글이 거듭 나와도 서로 달라요. */
export interface PatchLine {
  readonly id: number;
  readonly text: string;
  // hunk(@@), add(+), remove(-), same
  readonly kind: string;
}

function lineKind(line: string): string {
  if (line.startsWith("@@")) {
    return "hunk";
  }
  if (line.startsWith("+")) {
    return "add";
  }
  if (line.startsWith("-")) {
    return "remove";
  }
  return "same";
}

/** patch 글을 줄마다 종류를 붙여 나눕니다. */
export function patchLinesOf(patch: string): PatchLine[] {
  return patch.split("\n").map((line: string, index: number): PatchLine => ({ id: index, text: line, kind: lineKind(line) }));
}

// GitHub compare 의 파일 상태를 누구나 알아볼 말로 바꾼다. 모르는 상태는 그대로 보인다
const FILE_STATUS_LABELS: Readonly<Record<string, string>> = {
  added: "새 파일",
  removed: "지움",
  modified: "고침",
  renamed: "이름 바꿈",
  copied: "복사",
  changed: "고침",
};

export function fileStatusLabel(status: string): string {
  return FILE_STATUS_LABELS[status] ?? status;
}

/** 바뀐 파일들의 더한 줄 수 합입니다. */
export function additionsOf(files: readonly ChangedFile[]): number {
  return files.reduce((sum: number, file: ChangedFile): number => sum + file.additions, 0);
}

/** 바뀐 파일들의 뺀 줄 수 합입니다. */
export function deletionsOf(files: readonly ChangedFile[]): number {
  return files.reduce((sum: number, file: ChangedFile): number => sum + file.deletions, 0);
}
