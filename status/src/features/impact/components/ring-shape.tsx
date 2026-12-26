import type { JSX } from "react";

import type { RingDot } from "@/features/impact/types/ring-dot";
import styles from "./file-impact.module.css";

const DOT_RADIUS: number = 6;

export function RingShape({dot}: { dot: RingDot }): JSX.Element {
  if (dot.hop === 0) {
    return <rect className={styles.start} x={dot.x - DOT_RADIUS - 2} y={dot.y - DOT_RADIUS - 2} width={2 * DOT_RADIUS + 4} height={2 * DOT_RADIUS + 4} rx={3} />;
  }
  if (dot.test) {
    const top: string = `${dot.x},${dot.y - DOT_RADIUS - 1}`;
    const right: string = `${dot.x + DOT_RADIUS + 1},${dot.y + DOT_RADIUS}`;
    const left: string = `${dot.x - DOT_RADIUS - 1},${dot.y + DOT_RADIUS}`;
    return <path className={styles.test} d={`M${top} L${right} L${left} z`} />;
  }
  return <circle className={styles.file} cx={dot.x} cy={dot.y} r={DOT_RADIUS} />;
}
