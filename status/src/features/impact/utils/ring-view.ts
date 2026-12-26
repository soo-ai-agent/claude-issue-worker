import type { RingDot } from "@/features/impact/types/ring-dot";
import type { SpreadFile } from "@/features/impact/types/spread-file";

const MAX_LIST: number = 200;

export function baseNameOf(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

export function dotTitleOf(dot: RingDot): string {
  return `${dot.path} — ${dot.hop === 0 ? "고치는 파일" : `${dot.hop}단계`}${dot.test ? ", 테스트" : ""}`;
}

export function filesOfHop(files: readonly SpreadFile[], hop: number): SpreadFile[] {
  return files.filter((file: SpreadFile): boolean => file.hop === hop);
}

export function listedFilesOf(files: readonly SpreadFile[]): readonly SpreadFile[] {
  return files.slice(0, MAX_LIST);
}
