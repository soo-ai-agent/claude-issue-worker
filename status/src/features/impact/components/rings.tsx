import { RingDotMark } from "@/features/impact/components/ring-dot";
import type { RingLayout } from "@/features/impact/types/ring-layout";
import styles from "./file-impact.module.css";

const MAX_LABELS = 14;
const SMALLEST_WIDTH = 320;

interface RingsProps {
  layout: RingLayout;
  summary: string;
  knownPaths: Set<string>;
  getHref: (path: string) => string;
}

export function Rings({ layout, summary, knownPaths, getHref }: RingsProps) {
  const size = 2 * layout.halfSize;
  const hasLabels = layout.dots.length <= MAX_LABELS;
  return (
    <div
      className={styles.scroll}
      tabIndex={0}
      role="group"
      aria-label="영향 범위 그림. 화면이 좁으면 옆으로 밀어서 볼 수 있어요"
    >
      <svg
        className={styles.graph}
        viewBox={`${-layout.halfSize} ${-layout.halfSize} ${size} ${size}`}
        role="img"
        aria-label={summary}
        style={{
          maxWidth: Math.max(SMALLEST_WIDTH, size),
          minWidth: Math.min(size, Math.max(SMALLEST_WIDTH, size * 0.75)),
        }}
      >
        {layout.rings.map((ring) => (
          <g key={ring.hop}>
            <circle className={styles.ring} cx={0} cy={0} r={ring.radius} />
            <text className={styles.ringLabel} x={0} y={-ring.radius - 12}>
              {ring.hop}단계
            </text>
          </g>
        ))}
        {layout.lines.map((line) => (
          <line
            key={`${line.from}\n${line.to}`}
            className={styles.line}
            x1={line.x1}
            y1={line.y1}
            x2={line.x2}
            y2={line.y2}
          />
        ))}
        {layout.dots.map((dot) => (
          <RingDotMark
            key={dot.path}
            dot={dot}
            hasLabel={hasLabels}
            href={knownPaths.has(dot.path) ? `#${getHref(dot.path)}` : null}
          />
        ))}
      </svg>
    </div>
  );
}
