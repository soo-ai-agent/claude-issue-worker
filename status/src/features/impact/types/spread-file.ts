import type { ImpactFile } from "@/features/impact/types/impact-file";

/** 영향 받는 파일 하나입니다. via 는 한 단계 앞에서 이 파일로 이어진 파일이에요(그래프의 선). */
export interface SpreadFile extends ImpactFile {
  readonly via: string;
}
