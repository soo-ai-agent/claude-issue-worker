import type {
  Ring,
  RingDot,
  RingLayout,
  RingLine,
  Spread,
  SpreadFile,
} from "@/features/impact/types";

const FULL_CIRCLE = 2 * Math.PI;
const TOP_ANGLE = -Math.PI / 2;
const START_RING_RADIUS = 48;
const RING_STEP = 70;
const DOT_SPACING = 16;
const PADDING = 40;

export function makeRingLayout(spread: Spread, maxDots: number): RingLayout {
  const drawnFiles = spread.files.slice(0, maxDots);
  const dots: RingDot[] = [];
  const rings: Ring[] = [];
  const angleByPath = new Map<string, number>();

  function placeDots(files: { path: string; test: boolean }[], ring: Ring, angles: number[]) {
    files.forEach(({ path, test }, index) => {
      const angle = angles[index];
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

  const startFiles = spread.starts.map((path) => ({ path, test: false }));
  let radius = startFiles.length === 1 ? 0 : getRingRadius(startFiles.length, START_RING_RADIUS);
  placeDots(startFiles, { hop: 0, radius }, makeEvenAngles(startFiles.length));

  for (const { hop } of spread.hops) {
    const hopFiles = drawnFiles.filter((file) => file.hop === hop);
    if (hopFiles.length === 0) {
      break;
    }
    const files = sortByViaAngle(hopFiles, angleByPath);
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
  for (let index = 0; index < count; index += 1) {
    angles.push((FULL_CIRCLE * (index + 0.5)) / count + TOP_ANGLE);
  }
  return angles;
}

function sortByViaAngle(files: SpreadFile[], angleByPath: Map<string, number>): SpreadFile[] {
  const getViaAngle = (file: SpreadFile) => angleByPath.get(file.via) ?? 0;
  return files.toSorted((left, right) => getViaAngle(left) - getViaAngle(right));
}

function makeAnglesNearVia(
  files: SpreadFile[],
  angleByPath: Map<string, number>,
  minGap: number,
): number[] {
  const wantedAngles = files.map((file, index) => {
    const firstSibling = files.findIndex((other) => other.via === file.via);
    const lastSibling = files.findLastIndex((other) => other.via === file.via);
    const middle = (firstSibling + lastSibling) / 2;
    const viaAngle = angleByPath.get(file.via) ?? 0;
    return viaAngle + (index - middle) * minGap;
  });
  return moveAnglesApart(wantedAngles, minGap);
}

export function moveAnglesApart(wantedAngles: number[], minGap: number): number[] {
  const angles = [...wantedAngles];
  for (let index = 1; index < angles.length; index += 1) {
    angles[index] = Math.max(angles[index], angles[index - 1] + minGap);
  }
  const lastIndex = angles.length - 1;
  if (lastIndex > 0) {
    angles[lastIndex] = Math.min(angles[lastIndex], angles[0] + FULL_CIRCLE - minGap);
    for (let index = lastIndex - 1; index >= 0; index -= 1) {
      angles[index] = Math.min(angles[index], angles[index + 1] - minGap);
    }
  }
  return angles;
}

function makeRingLines(files: SpreadFile[], dots: RingDot[]): RingLine[] {
  const dotByPath = new Map<string, RingDot>();
  dots.forEach((dot) => dotByPath.set(dot.path, dot));
  const lines: RingLine[] = [];
  for (const file of files) {
    const from = dotByPath.get(file.via);
    const to = dotByPath.get(file.path);
    if (from !== undefined && to !== undefined) {
      lines.push({ from: file.via, to: file.path, x1: from.x, y1: from.y, x2: to.x, y2: to.y });
    }
  }
  return lines;
}

function findFirstOmittedHop(files: SpreadFile[], drawnFiles: SpreadFile[]) {
  if (files.length === drawnFiles.length) {
    return null;
  }
  const { hop } = files[drawnFiles.length];
  return { hop, isPartial: drawnFiles.some((file) => file.hop === hop) };
}
