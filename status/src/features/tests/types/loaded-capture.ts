import type { ImageSize } from "@/features/tests/types/image-size";

export interface LoadedCapture {
  blob: Blob;
  size: ImageSize | null;
}
