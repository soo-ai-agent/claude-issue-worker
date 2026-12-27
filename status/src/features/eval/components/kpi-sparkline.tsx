import type { Kpi } from "@/features/eval/types/kpi";
import { makeLinePath } from "@/features/eval/utils/chart";
import { makeSparkPoints } from "@/features/eval/utils/kpi";
import styles from "./kpi-cards.module.css";

const WIDTH = 120;
const HEIGHT = 32;
const INSET = 4;

export function KpiSparkline({ kpi }: { readonly kpi: Kpi }) {
  const points = makeSparkPoints(kpi, WIDTH, HEIGHT, INSET);
  if (points === null) {
    return <></>;
  }
  const last = points.at(-1) ?? null;
  return (
    <svg className={styles.spark} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
      <path d={makeLinePath(points)} />
      {last === null ? null : <circle cx={last.x} cy={last.y} r={3} />}
    </svg>
  );
}
