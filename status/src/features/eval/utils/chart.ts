// 선 그래프와 방사형 차트의 점 자리를 계산한다. 화면의 y 는 아래로 갈수록 커진다
export interface Point {
  x: number;
  y: number;
}

interface ValueRange {
  min: number;
  max: number;
}

export const RATIO_RANGE: ValueRange = { min: 0, max: 1 };

export function getValueRange(values: (number | null)[]): ValueRange {
  const numbers = values.filter((value) => value !== null);
  if (numbers.length === 0) {
    return RATIO_RANGE;
  }
  const min = Math.min(...numbers);
  const max = Math.max(...numbers);
  // 값이 모두 같으면 가운데에 평평한 선을 긋는다
  return min === max ? { min: min - 1, max: max + 1 } : { min, max };
}

// 값마다 점의 자리를 정한다. 가로로 고르게 놓고, 값이 없으면 점도 없다(null)
export function makeLinePoints(
  values: (number | null)[],
  width: number,
  height: number,
  range: ValueRange,
  inset: number,
): (Point | null)[] {
  const innerWidth = width - inset * 2;
  const innerHeight = height - inset * 2;
  return values.map((value, index) => {
    if (value === null) {
      return null;
    }
    const ratio = (value - range.min) / (range.max - range.min);
    const y = inset + (1 - ratio) * innerHeight;
    if (values.length === 1) {
      return { x: width / 2, y };
    }
    const step = innerWidth / (values.length - 1);
    return { x: inset + step * index, y };
  });
}

// 점을 잇는 SVG 선. 점이 없는 곳에서는 선을 끊는다. 예: 「M0 50 L33.33 0 M100 25」
export function makeLinePath(points: (Point | null)[]): string {
  const parts: string[] = [];
  let isDrawing = false;
  for (const point of points) {
    if (point === null) {
      isDrawing = false;
      continue;
    }
    const command = isDrawing ? "L" : "M";
    parts.push(`${command}${round(point.x)} ${round(point.y)}`);
    isDrawing = true;
  }
  return parts.join(" ");
}

// 방사형 차트에서 index 번째 축의 점. 첫 축은 위쪽이고 시계 방향으로 돈다
export function getRadarPoint(
  index: number,
  count: number,
  value: number,
  center: Point,
  radius: number,
): Point {
  const angle = (Math.PI * 2 * index) / count - Math.PI / 2;
  return {
    x: round(center.x + Math.cos(angle) * radius * value),
    y: round(center.y + Math.sin(angle) * radius * value),
  };
}

// 축마다 값의 자리를 잇는 다각형. 예: 「50,10 70,50 50,90」
export function makeRadarPolygon(values: (number | null)[], center: Point, radius: number): string {
  const corners = values.map((value, index) => {
    const point = getRadarPoint(index, values.length, value ?? 0, center, radius);
    return `${point.x},${point.y}`;
  });
  return corners.join(" ");
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

// 이름이 겹치지 않게, 위에서부터 앞 이름과 gap 만큼 벌어지도록 아래로 민다
export function spreadLabels(labelYs: number[], gap: number): number[] {
  const spreadYs = [...labelYs];
  const indexesFromTop = [...labelYs.keys()].sort((left, right) => labelYs[left] - labelYs[right]);
  let smallestY = -Infinity;
  for (const index of indexesFromTop) {
    spreadYs[index] = Math.max(spreadYs[index], smallestY);
    smallestY = spreadYs[index] + gap;
  }
  return spreadYs;
}
