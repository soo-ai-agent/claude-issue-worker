import type { JSX } from "react";

import type { RingDot } from "@/features/impact/types/ring-dot";
import styles from "./file-impact.module.css";

const DOT: number = 6;

/** 그림의 점 하나입니다. 출발 파일은 네모, 테스트는 세모, 그 밖의 파일은 동그라미. 모양으로도 가릅니다. */
export function RingShape({dot}: { dot: RingDot }): JSX.Element {
  if (dot.hop === 0) {
    return <rect className={styles.start} x={dot.x - DOT - 2} y={dot.y - DOT - 2} width={2 * DOT + 4} height={2 * DOT + 4} rx={3} />;
  }
  if (dot.test) {
    return <path className={styles.test} d={`M${dot.x},${dot.y - DOT - 1} L${dot.x + DOT + 1},${dot.y + DOT} L${dot.x - DOT - 1},${dot.y + DOT} z`} />;
  }
  return <circle className={styles.file} cx={dot.x} cy={dot.y} r={DOT} />;
}
