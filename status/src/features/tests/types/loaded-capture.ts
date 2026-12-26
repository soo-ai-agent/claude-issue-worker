import type { ImageSize } from "@/features/tests/types/image-size";

/** 받은 캡처 파일 하나입니다. 그림이면 실제 크기(size)가 있고, 그림이 아니면 null 이에요. */
export interface LoadedCapture {
  readonly blob: Blob;
  readonly size: ImageSize | null;
}
