import { queryOptions } from "@tanstack/react-query";

import { getCapture, testQueryKeys } from "@/lib/github/tests";

export interface LoadedImage {
  isImage: true;
  blob: Blob;
  width: number;
  height: number;
}

export type LoadedCapture = LoadedImage | { isImage: false; blob: Blob };

// 비공개 저장소의 그림은 주소만으로 열리지 않아 토큰으로 받는다
export function captureOptions(pr: number, uploadedAt: string, name: string) {
  return queryOptions({
    queryKey: testQueryKeys.capture(pr, uploadedAt, name),
    queryFn: (): Promise<LoadedCapture> => readCapture(pr, name),
    staleTime: Infinity,
  });
}

// GitHub 이 주는 형식(application/vnd.github.raw)이면 새 탭에서 열리지 않고 내려받아진다
const FILE_TYPES: Record<string, string> = {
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

async function readCapture(pr: number, name: string): Promise<LoadedCapture> {
  const file: Blob = await getCapture(pr, name);
  const extension: string = name.slice(name.lastIndexOf(".") + 1).toLowerCase();
  const isKnownType: boolean = Object.hasOwn(FILE_TYPES, extension);
  const blob: Blob = isKnownType ? new Blob([file], { type: FILE_TYPES[extension] }) : file;
  try {
    const bitmap: ImageBitmap = await createImageBitmap(blob);
    const { width, height }: ImageBitmap = bitmap;
    bitmap.close();
    return { isImage: true, blob, width, height };
  } catch {
    return { isImage: false, blob };
  }
}
