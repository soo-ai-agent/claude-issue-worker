import type { JSX } from "react";

import type { RingDot } from "@/features/impact/types/ring-dot";
import styles from "./file-impact.module.css";

const DOT_RADIUS: number = 6;

export function RingShape({dot}: { dot: RingDot }): JSX.Element {
  if (dot.hop === 0) {
    return <rect className={styles.start} x={dot.x - DOT_RADIUS - 2} y={dot.y - DOT_RADIUS - 2} width={2 * DOT_RADIUS + 4} height={2 * DOT_RADIUS + 4} rx={3} />;
  }
  if (dot.test) {
    return <path className={styles.test} d={`M${dot.x},${dot.y - DOT_RADIUS - 1} L${dot.x + DOT_RADIUS + 1},${dot.y + DOT_RADIUS} L${dot.x - DOT_RADIUS - 1},${dot.y + DOT_RADIUS} z`} />;
  }
  return <circle className={styles.file} cx={dot.x} cy={dot.y} r={DOT_RADIUS} />;
}
