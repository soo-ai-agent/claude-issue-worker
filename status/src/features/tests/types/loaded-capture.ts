import type { ImageSize } from "@/features/tests/types/image-size";

export interface LoadedCapture {
  readonly blob: Blob;
  readonly size: ImageSize | null;
}
