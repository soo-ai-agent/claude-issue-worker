import type { Ring } from "@/features/impact/types/ring";
import type { RingDot } from "@/features/impact/types/ring-dot";
import type { RingLayout } from "@/features/impact/types/ring-layout";
import type { RingLine } from "@/features/impact/types/ring-line";
import type { Spread } from "@/features/impact/types/spread";
import type { SpreadFile } from "@/features/impact/types/spread-file";

const FULL_CIRCLE: number = 2 * Math.PI;
const TOP_ANGLE: number = -Math.PI / 2;
const START_RING_RADIUS: number = 48;
const RING_STEP: number = 70;
const DOT_SPACING: number = 16;
const PADDING: number = 40;

export function makeRingLayout(spread: Spread, maxDots: number): RingLayout {
  const drawnFiles: SpreadFile[] = spread.files.slice(0, maxDots);
  const dots: RingDot[] = [];
  const rings: Ring[] = [];
  const angleByPath: Map<string, number> = new Map<string, number>();

  function placeDots(files: readonly { path: string; test: boolean }[], ring: Ring, angles: readonly number[]): void {
    files.forEach(({ path, test }, index: number): void => {
      const angle: number = angles[index];
      angleByPath.set(path, angle);
      dots.push({
        path,
        hop: ring.hop,
        test,
        x: ring.radius * Math.cos(angle),
        y: ring.radius * Math.sin(angle),
      });
    });
  }

  const startFiles = spread.starts.map((path: string) => ({ path, test: false }));
  let radius: number = startFiles.length === 1 ? 0 : getRingRadius(startFiles.length, START_RING_RADIUS);
  placeDots(startFiles, { hop: 0, radius }, makeEvenAngles(startFiles.length));

  for (const { hop } of spread.hops) {
    const hopFiles: SpreadFile[] = drawnFiles.filter((file: SpreadFile): boolean => file.hop === hop);
    if (hopFiles.length === 0) {
      break;
    }
    const files: SpreadFile[] = sortByViaAngle(hopFiles, angleByPath);
    radius = getRingRadius(files.length, radius + RING_STEP);
    const ring = { hop, radius };
    rings.push(ring);
    if (hop === 1) {
      placeDots(files, ring, makeEvenAngles(files.length));
    } else {
      placeDots(files, ring, makeAnglesNearVia(files, angleByPath, DOT_SPACING / radius));
    }
  }

  return {
    dots,
    lines: makeRingLines(drawnFiles, dots),
    rings,
    halfSize: radius + PADDING,
    omittedCount: spread.files.length - drawnFiles.length,
    firstOmittedHop: findFirstOmittedHop(spread.files, drawnFiles),
  };
}

function getRingRadius(dotCount: number, minRadius: number): number {
  return Math.max(minRadius, (dotCount * DOT_SPACING) / FULL_CIRCLE);
}

function makeEvenAngles(count: number): number[] {
  const angles: number[] = [];
  for (let index: number = 0; index < count; index += 1) {
    angles.push((FULL_CIRCLE * (index + 0.5)) / count + TOP_ANGLE);
  }
  return angles;
}

function sortByViaAngle(files: readonly SpreadFile[], angleByPath: Map<string, number>): SpreadFile[] {
  const getViaAngle = (file: SpreadFile): number => angleByPath.get(file.via) ?? 0;
  return files.toSorted((left: SpreadFile, right: SpreadFile): number => getViaAngle(left) - getViaAngle(right));
}

function makeAnglesNearVia(files: readonly SpreadFile[], angleByPath: Map<string, number>, minGap: number): number[] {
  const wantedAngles: number[] = files.map((file: SpreadFile, index: number): number => {
    const firstSibling: number = files.findIndex((other: SpreadFile): boolean => other.via === file.via);
    const lastSibling: number = files.findLastIndex((other: SpreadFile): boolean => other.via === file.via);
    const middle: number = (firstSibling + lastSibling) / 2;
    const viaAngle: number = angleByPath.get(file.via) ?? 0;
    return viaAngle + (index - middle) * minGap;
  });
  return moveAnglesApart(wantedAngles, minGap);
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

function makeRingLines(files: readonly SpreadFile[], dots: readonly RingDot[]): RingLine[] {
  const dotByPath: Map<string, RingDot> = new Map<string, RingDot>();
  dots.forEach((dot: RingDot): Map<string, RingDot> => dotByPath.set(dot.path, dot));
  const lines: RingLine[] = [];
  for (const file of files) {
    const from: RingDot | undefined = dotByPath.get(file.via);
    const to: RingDot | undefined = dotByPath.get(file.path);
    if (from !== undefined && to !== undefined) {
      lines.push({ from: file.via, to: file.path, x1: from.x, y1: from.y, x2: to.x, y2: to.y });
    }
  }
  return lines;
}

function findFirstOmittedHop(files: readonly SpreadFile[], drawnFiles: readonly SpreadFile[]) {
  if (files.length === drawnFiles.length) {
    return null;
  }
  const { hop }: SpreadFile = files[drawnFiles.length];
  return { hop, isPartial: drawnFiles.some((file: SpreadFile): boolean => file.hop === hop) };
}
