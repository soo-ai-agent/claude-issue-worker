import type { Capture } from "@/features/tests/types/capture";
import type { CaptureGroup } from "@/features/tests/types/capture-group";
import type { CaptureShot } from "@/features/tests/types/capture-shot";
import { CaptureKind, type TestStep, captureKindOf, captureTitle, stepOfCapture } from "@/features/tests/utils/tests";

const KIND_TITLE: Record<CaptureKind, string> = {
  [CaptureKind.WEB]: "웹 화면",
  [CaptureKind.MOBILE]: "모바일 화면",
};

/** 그림으로 읽힌 캡처만 고릅니다. 보고에서 찾은 테스트 이름이 가장 읽기 쉬워 제목으로 쓰고, 못 찾으면 폴더 이름을 풀어 써요. */
export function shotsOf(captures: readonly Capture[], steps: readonly TestStep[]): CaptureShot[] {
  return captures.flatMap((capture: Capture): CaptureShot[] => {
    if (capture.loaded === null || capture.loaded.size === null) {
      return [];
    }
    const step: TestStep | null = stepOfCapture(capture.name, steps);
    const title: string = step?.name ?? captureTitle(capture.name) ?? capture.name;
    return [{ name: capture.name, title: title, blob: capture.loaded.blob, width: capture.loaded.size.width, height: capture.loaded.size.height, step: step }];
  });
}

/** 웹 화면을 먼저, 모바일 화면을 다음에 묶습니다. 그림이 없는 종류는 뺍니다. 크게 보는 창에서 넘기는 순서도 같아요. */
export function captureGroupsOf(shots: readonly CaptureShot[]): CaptureGroup[] {
  return [CaptureKind.WEB, CaptureKind.MOBILE]
    .map((kind: CaptureKind): CaptureGroup => ({
      kind: kind,
      title: KIND_TITLE[kind],
      shots: shots.filter((shot: CaptureShot): boolean => captureKindOf(shot.width, shot.height) === kind),
    }))
    .filter((group: CaptureGroup): boolean => group.shots.length > 0);
}

/** 묶음 순서대로 편 그림들입니다. */
export function orderedShotsOf(groups: readonly CaptureGroup[]): CaptureShot[] {
  return groups.flatMap((group: CaptureGroup): readonly CaptureShot[] => group.shots);
}

/** 그리지 못한 캡처입니다: 그림이 아닌 파일(글 파일 등)과 읽지 못한 파일. */
export function undrawnCapturesOf(captures: readonly Capture[]): Capture[] {
  return captures.filter((capture: Capture): boolean => !capture.isPending && (capture.loaded === null || capture.loaded.size === null));
}
