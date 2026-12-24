import { type UseQueryResult, useQueries } from "@tanstack/react-query";

import { fetchCapture, testQueryKeys } from "@/api/tests";

/** 받은 캡처 파일 하나입니다. 그림이면 실제 크기(size)가 있고, 그림이 아니면 null 이에요. */
export interface LoadedCapture {
  readonly blob: Blob;
  readonly size: { readonly width: number; readonly height: number } | null;
}

export interface Capture {
  // captures/ 아래의 상대 경로
  readonly name: string;
  readonly isPending: boolean;
  // 받았으면 그 파일. 받는 중이거나 읽지 못했으면 null
  readonly loaded: LoadedCapture | null;
}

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

// 저장소가 비공개일 수 있어 그림도 토큰으로 받는다. 받은 김에 실제 크기를 재서 웹 화면과 모바일 화면을 가른다
async function loadCapture(pr: number, name: string): Promise<LoadedCapture> {
  const raw: Blob = await fetchCapture(pr, name);
  const type: string | undefined = FILE_TYPE[name.split(".").at(-1)?.toLowerCase() ?? ""];
  const blob: Blob = type === undefined ? raw : new Blob([raw], { type: type });
  try {
    const bitmap: ImageBitmap = await createImageBitmap(blob);
    const size: { width: number; height: number } = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return { blob: blob, size: size };
  } catch {
    // 그림으로 읽히지 않는 파일(글 파일 등)
    return { blob: blob, size: null };
  }
}

/** PR 의 마지막 결과에 딸린 캡처 파일들입니다. 결과가 바뀌면(at) 다시 받아요. */
export function useGetCaptures(pr: number | null, at: string, names: readonly string[]): Capture[] {
  const queries: UseQueryResult<LoadedCapture, Error>[] = useQueries({
    queries: names.map((name: string) => ({
      queryKey: testQueryKeys.capture(pr ?? 0, at, name),
      queryFn: () => loadCapture(pr ?? 0, name),
      enabled: pr !== null,
      staleTime: Infinity,
    })),
  });
  return names.map((name: string, index: number): Capture => ({
    name: name,
    isPending: queries[index].isPending,
    loaded: queries[index].data ?? null,
  }));
}
