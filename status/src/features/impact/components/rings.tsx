import type { JSX } from "react";
import type { Ring } from "@/features/impact/types/ring";
import type { RingDot } from "@/features/impact/types/ring-dot";
import type { RingLayout } from "@/features/impact/types/ring-layout";
import type { RingLine } from "@/features/impact/types/ring-line";
import styles from "./file-impact.module.css";

const MAX_LABELS: number = 14;
const SMALLEST_WIDTH: number = 320;
const DOT_RADIUS: number = 6;

interface RingsProps {
  layout: RingLayout;
  label: string;
  knownPaths: Set<string>;
  getHref: (path: string) => string;
}

export function Rings({ layout, label, knownPaths, getHref }: RingsProps): JSX.Element {
  const size: number = 2 * layout.halfSize;
  const hasLabels: boolean = layout.dots.length <= MAX_LABELS;
  return (
    <div className={styles.scroll} tabIndex={0} role="group" aria-label="영향 범위 그림. 화면이 좁으면 옆으로 밀어서 볼 수 있어요">
      <svg
        className={styles.graph}
        viewBox={`${-layout.halfSize} ${-layout.halfSize} ${size} ${size}`}
        role="img"
        aria-label={label}
        style={{
          maxWidth: Math.max(SMALLEST_WIDTH, size),
          minWidth: Math.min(size, Math.max(SMALLEST_WIDTH, size * 0.75)),
        }}
      >
        {layout.rings.map(
          (ring: Ring): JSX.Element => (
            <g key={ring.hop}>
              <circle className={styles.ring} cx={0} cy={0} r={ring.radius} />
              <text className={styles.ringLabel} x={0} y={-ring.radius - 12}>
                {ring.hop}단계
              </text>
            </g>
          ),
        )}
        {layout.lines.map(
          (line: RingLine): JSX.Element => (
            <line key={`${line.from}\n${line.to}`} className={styles.line} x1={line.x1} y1={line.y1} x2={line.x2} y2={line.y2} />
          ),
        )}
        {layout.dots.map(
          (dot: RingDot): JSX.Element => (
            <Dot key={dot.path} dot={dot} hasLabel={hasLabels || dot.hop === 0} href={knownPaths.has(dot.path) ? `#${getHref(dot.path)}` : undefined} />
          ),
        )}
      </svg>
    </div>
  );
}

interface DotProps {
  dot: RingDot;
  hasLabel: boolean;
  href: string | undefined;
}

function Dot({ dot, hasLabel, href }: DotProps): JSX.Element {
  const isStart: boolean = dot.hop === 0;
  const hopText: string = isStart ? "고치는 파일" : `${dot.hop}단계`;
  const testText: "" | ", 테스트" = dot.test ? ", 테스트" : "";
  const content: JSX.Element = (
    <>
      <title>{`${dot.path} — ${hopText}${testText}`}</title>
      <circle className={styles.hit} cx={dot.x} cy={dot.y} r={DOT_RADIUS + 6} />
      <DotShape dot={dot} />
      {hasLabel ? (
        <text className={styles.label} data-start={isStart ? "" : undefined} x={dot.x} y={dot.y + DOT_RADIUS + 16}>
          {dot.path.slice(dot.path.lastIndexOf("/") + 1)}
        </text>
      ) : (
        <></>
      )}
    </>
  );
  if (href === undefined) {
    return <g className={styles.dot}>{content}</g>;
  }
  return (
    <a className={styles.dot} href={href} tabIndex={-1}>
      {content}
    </a>
  );
}

function DotShape({ dot }: { dot: RingDot }): JSX.Element {
  if (dot.hop === 0) {
    const halfSide: number = DOT_RADIUS + 2;
    return <rect className={styles.start} x={dot.x - halfSide} y={dot.y - halfSide} width={2 * halfSide} height={2 * halfSide} rx={3} />;
  }
  if (dot.test) {
    const top: string = `${dot.x},${dot.y - DOT_RADIUS - 1}`;
    const right: string = `${dot.x + DOT_RADIUS + 1},${dot.y + DOT_RADIUS}`;
    const left: string = `${dot.x - DOT_RADIUS - 1},${dot.y + DOT_RADIUS}`;
    return <path className={styles.test} d={`M${top} L${right} L${left} z`} />;
  }
  return <circle className={styles.file} cx={dot.x} cy={dot.y} r={DOT_RADIUS} />;
}
