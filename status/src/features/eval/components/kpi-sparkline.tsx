import type { JSX } from "react";

import type { Kpi } from "@/features/eval/types/kpi";
import { type Point, makeLinePath } from "@/features/eval/utils/chart";
import { makeSparkPoints } from "@/features/eval/utils/kpi";
import styles from "./kpi-cards.module.css";

const WIDTH: number = 120;
const HEIGHT: number = 32;
const INSET: number = 4;

export function KpiSparkline({ kpi }: { readonly kpi: Kpi }): JSX.Element {
  const points: (Point | null)[] | null = makeSparkPoints(kpi, WIDTH, HEIGHT, INSET);
  if (points === null) {
    return <></>;
  }
  const last: Point | null = points.at(-1) ?? null;
  return (
    <svg className={styles.spark} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
      <path d={makeLinePath(points)} />
      {last === null ? null : <circle cx={last.x} cy={last.y} r={3} />}
    </svg>
  );
}
