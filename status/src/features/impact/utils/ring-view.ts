import type { RingDot } from "@/features/impact/types/ring-dot";
import type { SpreadFile } from "@/features/impact/types/spread-file";

const MAX_LISTED_FILES: number = 200;

export function getFileName(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

export function makeDotTitle(dot: RingDot): string {
  const hopLabel: string = dot.hop === 0 ? "고치는 파일" : `${dot.hop}단계`;
  const testLabel: string = dot.test ? ", 테스트" : "";
  return `${dot.path} — ${hopLabel}${testLabel}`;
}

export function filterFilesByHop(files: readonly SpreadFile[], hop: number): SpreadFile[] {
  return files.filter((file: SpreadFile): boolean => file.hop === hop);
}

export function cutFileList(files: readonly SpreadFile[]): readonly SpreadFile[] {
  return files.slice(0, MAX_LISTED_FILES);
}
