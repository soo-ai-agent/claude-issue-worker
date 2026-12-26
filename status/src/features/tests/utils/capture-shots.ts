import type { Capture } from "@/features/tests/types/capture";
import type { CaptureGroup } from "@/features/tests/types/capture-group";
import type { CaptureShot } from "@/features/tests/types/capture-shot";
import { CaptureKind, type TestStep, getCaptureKind, findCaptureTitle, findCaptureStep } from "@/features/tests/utils/tests";

const KIND_TITLE: Record<CaptureKind, string> = {
  [CaptureKind.WEB]: "웹 화면",
  [CaptureKind.MOBILE]: "모바일 화면",
};

export function makeShots(captures: readonly Capture[], steps: readonly TestStep[]): CaptureShot[] {
  return captures.flatMap((capture: Capture): CaptureShot[] => {
    if (capture.loaded === null || capture.loaded.size === null) {
      return [];
    }
    const step: TestStep | null = findCaptureStep(capture.name, steps);
    const title: string = step?.name ?? findCaptureTitle(capture.name) ?? capture.name;
    return [{ name: capture.name, title: title, blob: capture.loaded.blob, width: capture.loaded.size.width, height: capture.loaded.size.height, step: step }];
  });
}

export function groupShotsByKind(shots: readonly CaptureShot[]): CaptureGroup[] {
  return [CaptureKind.WEB, CaptureKind.MOBILE]
    .map((kind: CaptureKind): CaptureGroup => ({
      kind: kind,
      title: KIND_TITLE[kind],
      shots: shots.filter((shot: CaptureShot): boolean => getCaptureKind(shot.width, shot.height) === kind),
    }))
    .filter((group: CaptureGroup): boolean => group.shots.length > 0);
}

export function getOrderedShots(groups: readonly CaptureGroup[]): CaptureShot[] {
  return groups.flatMap((group: CaptureGroup): readonly CaptureShot[] => group.shots);
}

export function getUnshownCaptures(captures: readonly Capture[]): Capture[] {
  return captures.filter((capture: Capture): boolean => !capture.isPending && (capture.loaded === null || capture.loaded.size === null));
}
