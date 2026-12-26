/** SVG 위의 점입니다. */
export interface Point {
  readonly x: number;
  readonly y: number;
}

/** 값의 범위입니다. 비율 지표는 0~1 로 고정하고, 초와 비용은 값에서 구합니다. */
export interface Domain {
  readonly min: number;
  readonly max: number;
}

export const RATIO_DOMAIN: Domain = { min: 0, max: 1 };

/** 값들을 담는 범위입니다. 값이 모두 같으면 선이 가운데 놓이게 위아래로 넓힙니다. */
export function domainOf(values: readonly (number | null)[]): Domain {
  const present: number[] = values.filter((value: number | null): value is number => value !== null);
  if (present.length === 0) {
    return RATIO_DOMAIN;
  }
  const min: number = Math.min(...present);
  const max: number = Math.max(...present);
  return min === max ? { min: min - 1, max: max + 1 } : { min: min, max: max };
}

/**
 * 값들을 왼쪽에서 오른쪽으로 고르게 놓은 점입니다. y 는 위가 0 인 SVG 좌표입니다. 빈 값은 null 로 남겨 선을 끊습니다.
 *
 * @param inset - 끝 점과 표지가 잘리지 않게 사방에 두는 여백.
 */
export function linePoints(values: readonly (number | null)[], width: number, height: number, domain: Domain, inset: number): (Point | null)[] {
  const step: number = values.length > 1 ? (width - inset * 2) / (values.length - 1) : 0;
  const span: number = domain.max - domain.min;
  return values.map((value: number | null, index: number): Point | null => {
    if (value === null) {
      return null;
    }
    const x: number = values.length > 1 ? inset + step * index : width / 2;
    return { x: x, y: inset + (1 - (value - domain.min) / span) * (height - inset * 2) };
  });
}

/** 점들을 잇는 path 입니다. 빈 값에서 선을 끊고 다음 점에서 다시 시작합니다. */
export function pathOf(points: readonly (Point | null)[]): string {
  let isDrawing: boolean = false;
  const parts: string[] = [];
  for (const point of points) {
    if (point === null) {
      isDrawing = false;
      continue;
    }
    parts.push(`${isDrawing ? "L" : "M"}${round(point.x)} ${round(point.y)}`);
    isDrawing = true;
  }
  return parts.join(" ");
}

/**
 * 방사형 차트에서 i 번째 축 위, 중심에서 value 만큼 떨어진 점입니다. 첫 축은 위쪽이고 시계 방향으로 돕니다.
 *
 * @param value - 0~1. 1 이면 반지름 끝입니다.
 */
export function radarPoint(index: number, count: number, value: number, center: Point, radius: number): Point {
  const angle: number = (Math.PI * 2 * index) / count - Math.PI / 2;
  return { x: round(center.x + Math.cos(angle) * radius * value), y: round(center.y + Math.sin(angle) * radius * value) };
}

/** 방사형 차트의 다각형 points 속성입니다. 빈 값은 중심에 놓습니다. */
export function radarPolygon(values: readonly (number | null)[], center: Point, radius: number): string {
  return values
    .map((value: number | null, index: number): Point => radarPoint(index, values.length, value ?? 0, center, radius))
    .map((point: Point): string => `${point.x},${point.y}`)
    .join(" ");
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

/** 선 끝에 붙이는 이름이 겹치지 않게 위아래로 벌린 y 입니다. 들어온 순서대로 돌려줍니다. */
export function spreadLabels(ys: readonly number[], gap: number): number[] {
  const order: number[] = ys.map((_: number, index: number): number => index).sort((a: number, b: number): number => ys[a] - ys[b]);
  const spread: number[] = [...ys];
  for (let position = 1; position < order.length; position += 1) {
    const above: number = spread[order[position - 1]];
    spread[order[position]] = Math.max(spread[order[position]], above + gap);
  }
  return spread;
}
