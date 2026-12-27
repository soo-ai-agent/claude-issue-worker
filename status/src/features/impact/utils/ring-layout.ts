// 영향 범위 그림에서 파일마다 점을 놓을 자리를 정한다.
// 고치는 파일을 가운데에 두고, 한 단계 멀어질 때마다 바깥 원에 놓는다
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

export function layoutRings(spread: Spread, maxDots: number): RingLayout {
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
  // 고치는 파일이 하나면 한가운데에, 여럿이면 가운데의 작은 원에 둘러 놓는다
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

// 점이 많아 서로 닿을 것 같으면 원을 키운다
function getRingRadius(dotCount: number, minRadius: number): number {
  return Math.max(minRadius, (dotCount * DOT_SPACING) / FULL_CIRCLE);
}

// 원을 count 개로 똑같이 나눈 각도. 맨 위에서 시작한다
function makeEvenAngles(count: number): number[] {
  const angles: number[] = [];
  for (let index = 0; index < count; index += 1) {
    angles.push((FULL_CIRCLE * (index + 0.5)) / count + TOP_ANGLE);
  }
  return angles;
}

// 거쳐 온 파일(via)의 각도 차례로 늘어놓아야 선이 덜 엇갈린다
function sortByViaAngle(files: SpreadFile[], angleByPath: Map<string, number>): SpreadFile[] {
  const getViaAngle = (file: SpreadFile) => angleByPath.get(file.via) ?? 0;
  return files.toSorted((left, right) => getViaAngle(left) - getViaAngle(right));
}

// 같은 파일을 거쳐 온 형제들을 그 파일의 각도 둘레에 모아 놓는다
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

// 이웃한 점이 minGap 보다 가까우면 벌린다
export function moveAnglesApart(wantedAngles: number[], minGap: number): number[] {
  const angles = [...wantedAngles];
  for (let index = 1; index < angles.length; index += 1) {
    angles[index] = Math.max(angles[index], angles[index - 1] + minGap);
  }
  // 끝이 한 바퀴를 넘어 처음과 겹치면 뒤에서부터 되당긴다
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
