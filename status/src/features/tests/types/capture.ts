import type { LoadedCapture } from "@/features/tests/types/loaded-capture";

/** 결과에 딸린 캡처 파일 하나와 그것을 받은 상태입니다. */
export interface Capture {
  // captures/ 아래의 상대 경로
  readonly name: string;
  readonly isPending: boolean;
  // 받았으면 그 파일. 받는 중이거나 읽지 못했으면 null
  readonly loaded: LoadedCapture | null;
}
