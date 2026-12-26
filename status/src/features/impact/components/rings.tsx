import type { JSX } from "react";

import { RingDotMark } from "@/features/impact/components/ring-dot";
import type { Ring } from "@/features/impact/types/ring";
import type { RingDot } from "@/features/impact/types/ring-dot";
import type { RingLayout } from "@/features/impact/types/ring-layout";
import type { RingLine } from "@/features/impact/types/ring-line";
import styles from "./file-impact.module.css";

const MAX_LABELS: number = 14;
const SMALLEST_WIDTH: number = 320;

interface RingsProps {
  readonly layout: RingLayout;
  readonly summary: string;
  readonly knownPaths: ReadonlySet<string>;
  readonly getHref: (path: string) => string;
}

export function Rings({layout, summary, knownPaths, getHref}: RingsProps): JSX.Element {
  const size: number = 2 * layout.halfSize;
  const hasLabels: boolean = layout.dots.length <= MAX_LABELS;
  return (
    <div className={styles.scroll} tabIndex={0} role="group" aria-label="영향 범위 그림. 화면이 좁으면 옆으로 밀어서 볼 수 있어요">
      <svg
        className={styles.graph}
        viewBox={`${-layout.halfSize} ${-layout.halfSize} ${size} ${size}`}
        role="img"
        aria-label={summary}
        style={{ maxWidth: Math.max(SMALLEST_WIDTH, size), minWidth: Math.min(size, Math.max(SMALLEST_WIDTH, size * 0.75)) }}
      >
        {layout.rings.map((ring: Ring): JSX.Element => (
          <g key={ring.hop}>
            <circle className={styles.ring} cx={0} cy={0} r={ring.radius} />
            <text className={styles.ringLabel} x={0} y={-ring.radius - 12}>{ring.hop}단계</text>
          </g>
        ))}
        {layout.lines.map((line: RingLine): JSX.Element => (
          <line key={`${line.from}\n${line.to}`} className={styles.line} x1={line.x1} y1={line.y1} x2={line.x2} y2={line.y2} />
        ))}
        {layout.dots.map((dot: RingDot): JSX.Element => (
          <RingDotMark key={dot.path} dot={dot} hasLabel={hasLabels} href={knownPaths.has(dot.path) ? `#${getHref(dot.path)}` : null} />
        ))}
      </svg>
    </div>
  );
}
