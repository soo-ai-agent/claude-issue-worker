import type { ImageSize } from "@/features/tests/types/image-size";
import type { LoadedCapture } from "@/features/tests/types/loaded-capture";

// GitHub 은 원문을 제 형식 이름(application/vnd.github.raw)으로 준다. 그대로면 새 탭에서 열리지 않고 내려받아져, 확장자로 형식을 붙인다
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

/**
 * 받은 캡처 파일에 형식을 붙이고, 그림이면 실제 크기를 잽니다. 크기로 웹 화면과 모바일 화면을 갈라요.
 *
 * @param raw - GitHub 에서 받은 원문.
 * @param name - 캡처 파일 경로. 확장자로 형식을 정해요.
 */
export async function readCapture(raw: Blob, name: string): Promise<LoadedCapture> {
  const type: string | undefined = FILE_TYPE[name.split(".").at(-1)?.toLowerCase() ?? ""];
  const blob: Blob = type === undefined ? raw : new Blob([raw], { type: type });
  try {
    const bitmap: ImageBitmap = await createImageBitmap(blob);
    const size: ImageSize = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return { blob: blob, size: size };
  } catch {
    // 요청 실패가 아니다. 그림으로 읽히지 않는 파일(글 파일 등)이라 크기 없이 돌려준다
    return { blob: blob, size: null };
  }
}
