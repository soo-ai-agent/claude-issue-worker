import type { RingDot } from "@/features/impact/types/ring-dot";
import type { RingLine } from "@/features/impact/types/ring-line";

/** 단계마다 한 겹씩 둥글게 놓은 배치입니다. 좌표의 원점은 그림의 가운데예요. */
export interface RingLayout {
  readonly dots: readonly RingDot[];
  readonly lines: readonly RingLine[];
  // 단계별 원의 반지름. 그린 단계만 있어요
  readonly rings: readonly { readonly hop: number; readonly radius: number }[];
  // 그림의 한 변 길이의 절반
  readonly half: number;
  // 한도 때문에 그리지 않은 영향 파일 수
  readonly omitted: number;
  // 그림에서 빠지기 시작한 단계. 그 단계의 일부는 그렸으면 isPartial 이 true. 빠진 것이 없으면 null
  readonly omittedFrom: { readonly hop: number; readonly isPartial: boolean } | null;
}
