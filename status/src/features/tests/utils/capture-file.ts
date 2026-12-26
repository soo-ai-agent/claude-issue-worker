import type { ImageSize } from "@/features/tests/types/image-size";
import type { LoadedCapture } from "@/features/tests/types/loaded-capture";

// GitHub 이 주는 형식(application/vnd.github.raw)으로는 새 탭에서 열리지 않고 내려받아진다
const FILE_TYPE: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  txt: "text/plain;charset=utf-8",
  log: "text/plain;charset=utf-8",
  md: "text/plain;charset=utf-8",
  json: "text/plain;charset=utf-8",
};

export async function readCapture(raw: Blob, name: string): Promise<LoadedCapture> {
  const type: string | undefined = FILE_TYPE[name.split(".").at(-1)?.toLowerCase() ?? ""];
  const blob: Blob = type === undefined ? raw : new Blob([raw], { type: type });
  try {
    const bitmap: ImageBitmap = await createImageBitmap(blob);
    const size: ImageSize = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return { blob: blob, size: size };
  } catch {
    return { blob: blob, size: null };
  }
}
