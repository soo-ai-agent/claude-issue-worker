import type { JSX } from "react";

import type { Kpi } from "@/features/eval/types/kpi";
import { type Point, pathOf } from "@/features/eval/utils/chart";
import { sparkPointsOf } from "@/features/eval/utils/kpi";
import styles from "./kpi-cards.module.css";

const WIDTH: number = 120;
const HEIGHT: number = 32;
const INSET: number = 4;

/** 지표의 추이를 그린 작은 선입니다. 선이 되지 않을 만큼 기록이 적으면 그리지 않아요. */
export function KpiSparkline({ kpi }: { readonly kpi: Kpi }): JSX.Element {
  const points: (Point | null)[] | null = sparkPointsOf(kpi, WIDTH, HEIGHT, INSET);
  if (points === null) {
    return <></>;
  }
  const last: Point | null = points.at(-1) ?? null;
  return (
    <svg className={styles.spark} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
      <path d={pathOf(points)} />
      {last === null ? null : <circle cx={last.x} cy={last.y} r={3} />}
    </svg>
  );
}
