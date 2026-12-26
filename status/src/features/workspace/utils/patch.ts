import type { ChangedFile } from "@/types/changed-file";

export interface PatchLine {
  readonly id: number;
  readonly text: string;
  readonly kind: string;
}

function getPatchLineKind(line: string): string {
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

export function makePatchLines(patch: string): PatchLine[] {
  return patch.split("\n").map((line: string, index: number): PatchLine => ({ id: index, text: line, kind: getPatchLineKind(line) }));
}

const FILE_STATUS_LABELS: Readonly<Record<string, string>> = {
  added: "새 파일",
  removed: "지움",
  modified: "고침",
  renamed: "이름 바꿈",
  copied: "복사",
  changed: "고침",
};

export function getFileStatusLabel(status: string): string {
  return FILE_STATUS_LABELS[status] ?? status;
}

export function countAdditions(files: readonly ChangedFile[]): number {
  return files.reduce((sum: number, file: ChangedFile): number => sum + file.additions, 0);
}

export function countDeletions(files: readonly ChangedFile[]): number {
  return files.reduce((sum: number, file: ChangedFile): number => sum + file.deletions, 0);
}
