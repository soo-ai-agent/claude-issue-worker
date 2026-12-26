import type { Capture } from "@/features/tests/types/capture";
import type { CaptureGroup } from "@/features/tests/types/capture-group";
import type { CaptureShot } from "@/features/tests/types/capture-shot";
import { CaptureKind, type TestStep, captureKindOf, captureTitle, stepOfCapture } from "@/features/tests/utils/tests";

const KIND_TITLE: Record<CaptureKind, string> = {
  [CaptureKind.WEB]: "웹 화면",
  [CaptureKind.MOBILE]: "모바일 화면",
};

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

export function captureGroupsOf(shots: readonly CaptureShot[]): CaptureGroup[] {
  return [CaptureKind.WEB, CaptureKind.MOBILE]
    .map((kind: CaptureKind): CaptureGroup => ({
      kind: kind,
      title: KIND_TITLE[kind],
      shots: shots.filter((shot: CaptureShot): boolean => captureKindOf(shot.width, shot.height) === kind),
    }))
    .filter((group: CaptureGroup): boolean => group.shots.length > 0);
}

export function orderedShotsOf(groups: readonly CaptureGroup[]): CaptureShot[] {
  return groups.flatMap((group: CaptureGroup): readonly CaptureShot[] => group.shots);
}

export function undrawnCapturesOf(captures: readonly Capture[]): Capture[] {
  return captures.filter((capture: Capture): boolean => !capture.isPending && (capture.loaded === null || capture.loaded.size === null));
}
