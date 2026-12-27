import type { Capture } from "@/features/tests/types/capture";
import type { CaptureGroup } from "@/features/tests/types/capture-group";
import type { CaptureShot } from "@/features/tests/types/capture-shot";
import {
  CaptureKind,
  type TestStep,
  getCaptureKind,
  findCaptureTitle,
  findCaptureStep,
} from "@/features/tests/utils/tests";

const KIND_TITLE: Record<CaptureKind, string> = {
  [CaptureKind.WEB]: "웹 화면",
  [CaptureKind.MOBILE]: "모바일 화면",
};

export function makeShots(captures: Capture[], steps: TestStep[]): CaptureShot[] {
  return captures.flatMap((capture): CaptureShot[] => {
    if (capture.loaded === null || capture.loaded.size === null) {
      return [];
    }
    const step = findCaptureStep(capture.name, steps);
    const title = step?.name ?? findCaptureTitle(capture.name) ?? capture.name;
    return [
      {
        name: capture.name,
        title,
        blob: capture.loaded.blob,
        width: capture.loaded.size.width,
        height: capture.loaded.size.height,
        step,
      },
    ];
  });
}

export function groupShotsByKind(shots: CaptureShot[]): CaptureGroup[] {
  return [CaptureKind.WEB, CaptureKind.MOBILE]
    .map((kind): CaptureGroup => ({
      kind,
      title: KIND_TITLE[kind],
      shots: shots.filter((shot) => getCaptureKind(shot.width, shot.height) === kind),
    }))
    .filter((group) => group.shots.length > 0);
}

export function getOrderedShots(groups: CaptureGroup[]): CaptureShot[] {
  return groups.flatMap((group) => group.shots);
}

export function getUnshownCaptures(captures: Capture[]): Capture[] {
  return captures.filter(
    (capture) => !capture.isPending && (capture.loaded === null || capture.loaded.size === null),
  );
}
