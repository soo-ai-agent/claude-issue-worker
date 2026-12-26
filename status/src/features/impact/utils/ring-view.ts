import type { RingDot } from "@/features/impact/types/ring-dot";
import type { SpreadFile } from "@/features/impact/types/spread-file";

// 한 단계의 목록에 싣는 파일의 한도. 넘으면 화면이 멈추지 않게 자르고, 잘랐다고 알린다
const MAX_LIST: number = 200;

/** 경로의 마지막 마디(파일 이름)입니다. */
export function baseNameOf(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

/** 그림의 점에 올렸을 때 보이는 설명입니다. */
export function dotTitleOf(dot: RingDot): string {
  return `${dot.path} — ${dot.hop === 0 ? "고치는 파일" : `${dot.hop}단계`}${dot.test ? ", 테스트" : ""}`;
}

/** 그 단계의 파일입니다. */
export function filesOfHop(files: readonly SpreadFile[], hop: number): SpreadFile[] {
  return files.filter((file: SpreadFile): boolean => file.hop === hop);
}

/** 목록에 실을 만큼만 자른 파일입니다. */
export function listedFilesOf(files: readonly SpreadFile[]): readonly SpreadFile[] {
  return files.slice(0, MAX_LIST);
}
