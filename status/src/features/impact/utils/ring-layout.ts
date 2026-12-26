import type { Ring } from "@/features/impact/types/ring";
import type { RingDot } from "@/features/impact/types/ring-dot";
import type { OmittedHop, RingLayout } from "@/features/impact/types/ring-layout";
import type { RingLine } from "@/features/impact/types/ring-line";
import type { Spread } from "@/features/impact/types/spread";
import type { SpreadFile } from "@/features/impact/types/spread-file";
import { filterFilesByHop } from "@/features/impact/utils/ring-view";

type RingFile = Pick<SpreadFile, "path" | "test">;

const FULL_CIRCLE: number = 2 * Math.PI;
const TOP_ANGLE: number = -Math.PI / 2;
const START_RING_RADIUS: number = 48;
const RING_STEP: number = 70;
const DOT_SPACING: number = 16;
const PADDING: number = 40;

function getRingRadius(dotCount: number, minRadius: number): number {
  return Math.max(minRadius, (dotCount * DOT_SPACING) / FULL_CIRCLE);
}

function makeEvenAngles(count: number): number[] {
  return Array.from({ length: count }, (_: unknown, index: number): number => (FULL_CIRCLE * (index + 0.5)) / count + TOP_ANGLE);
}

export function moveAnglesApart(wantedAngles: readonly number[], minGap: number): number[] {
  const angles: number[] = [...wantedAngles];
  for (let index: number = 1; index < angles.length; index += 1) {
    angles[index] = Math.max(angles[index], angles[index - 1] + minGap);
  }
  const lastIndex: number = angles.length - 1;
  if (lastIndex > 0) {
    angles[lastIndex] = Math.min(angles[lastIndex], angles[0] + FULL_CIRCLE - minGap);
    for (let index: number = lastIndex - 1; index >= 0; index -= 1) {
      angles[index] = Math.min(angles[index], angles[index + 1] - minGap);
    }
  }
  return angles;
}

function makeAnglesNearVia(files: readonly SpreadFile[], angleByPath: ReadonlyMap<string, number>, minGap: number): number[] {
  const wantedAngles: number[] = files.map((file: SpreadFile, index: number): number => {
    const isSibling = (other: SpreadFile): boolean => other.via === file.via;
    const middleIndex: number = (files.findIndex(isSibling) + files.findLastIndex(isSibling)) / 2;
    return (angleByPath.get(file.via) ?? 0) + (index - middleIndex) * minGap;
  });
  return moveAnglesApart(wantedAngles, minGap);
}

function sortByViaAngle(files: readonly SpreadFile[], angleByPath: ReadonlyMap<string, number>): SpreadFile[] {
  return files.toSorted((left: SpreadFile, right: SpreadFile): number => (angleByPath.get(left.via) ?? 0) - (angleByPath.get(right.via) ?? 0));
}

function makeRingLines(files: readonly SpreadFile[], dots: readonly RingDot[]): RingLine[] {
  const dotByPath: Map<string, RingDot> = new Map(dots.map((dot: RingDot): [string, RingDot] => [dot.path, dot]));
  return files.flatMap((file: SpreadFile): RingLine[] => {
    const from: RingDot | undefined = dotByPath.get(file.via);
    const to: RingDot | undefined = dotByPath.get(file.path);
    return from === undefined || to === undefined ? [] : [{ from: file.via, to: file.path, x1: from.x, y1: from.y, x2: to.x, y2: to.y }];
  });
}

function findFirstOmittedHop(files: readonly SpreadFile[], drawnFiles: readonly SpreadFile[]): OmittedHop | null {
  if (files.length === drawnFiles.length) {
    return null;
  }
  const { hop }: SpreadFile = files[drawnFiles.length];
  return { hop: hop, isPartial: drawnFiles.some((file: SpreadFile): boolean => file.hop === hop) };
}

export function layoutRings(spread: Spread, maxDots: number): RingLayout {
  const drawnFiles: readonly SpreadFile[] = spread.files.slice(0, maxDots);
  const dots: RingDot[] = [];
  const rings: Ring[] = [];
  const angleByPath: Map<string, number> = new Map();

  function placeRing(files: readonly RingFile[], ring: Ring, angles: readonly number[]): void {
    files.forEach((file: RingFile, index: number): void => {
      const angle: number = angles[index];
      angleByPath.set(file.path, angle);
      dots.push({ path: file.path, hop: ring.hop, test: file.test, x: ring.radius * Math.cos(angle), y: ring.radius * Math.sin(angle) });
    });
  }

  const startFiles: RingFile[] = spread.starts.map((path: string): RingFile => ({ path: path, test: false }));
  let radius: number = startFiles.length === 1 ? 0 : getRingRadius(startFiles.length, START_RING_RADIUS);
  placeRing(startFiles, { hop: 0, radius: radius }, makeEvenAngles(startFiles.length));

  for (const { hop } of spread.hops) {
    const files: SpreadFile[] = sortByViaAngle(filterFilesByHop(drawnFiles, hop), angleByPath);
    if (files.length === 0) {
      break;
    }
    radius = getRingRadius(files.length, radius + RING_STEP);
    const ring: Ring = { hop: hop, radius: radius };
    const angles: number[] = hop === 1 ? makeEvenAngles(files.length) : makeAnglesNearVia(files, angleByPath, DOT_SPACING / radius);
    placeRing(files, ring, angles);
    rings.push(ring);
  }

  return {
    dots: dots,
    lines: makeRingLines(drawnFiles, dots),
    rings: rings,
    halfSize: radius + PADDING,
    omittedCount: spread.files.length - drawnFiles.length,
    firstOmittedHop: findFirstOmittedHop(spread.files, drawnFiles),
  };
}
