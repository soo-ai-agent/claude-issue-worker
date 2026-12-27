// 영향 범위 그림. 가운데의 네모가 고치는 파일이고, 바깥 원일수록 여러 파일을 거쳐 닿는 파일이다
import type { RingDot, RingLayout } from "@/features/impact/types";
import styles from "./file-impact.module.css";

const MAX_LABELS = 14;
const SMALLEST_WIDTH = 320;
const DOT_RADIUS = 6;

interface RingsProps {
  layout: RingLayout;
  label: string;
  knownPaths: Set<string>;
  getHref: (path: string) => string;
}

export function Rings({ layout, label, knownPaths, getHref }: RingsProps) {
  const size = 2 * layout.halfSize;
  // 점이 많으면 이름이 겹쳐서, 고치는 파일의 이름만 적는다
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
        aria-label={label}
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
          <Dot
            key={dot.path}
            dot={dot}
            hasLabel={hasLabels || dot.hop === 0}
            href={knownPaths.has(dot.path) ? `#${getHref(dot.path)}` : undefined}
          />
        ))}
      </svg>
    </div>
  );
}

interface DotProps {
  dot: RingDot;
  hasLabel: boolean;
  // 지금 코드에 없는 파일이면 링크가 아니라서 undefined 다
  href: string | undefined;
}

function Dot({ dot, hasLabel, href }: DotProps) {
  const isStart = dot.hop === 0;
  const hopText = isStart ? "고치는 파일" : `${dot.hop}단계`;
  const testText = dot.test ? ", 테스트" : "";
  const content = (
    <>
      <title>{`${dot.path} — ${hopText}${testText}`}</title>
      <circle className={styles.hit} cx={dot.x} cy={dot.y} r={DOT_RADIUS + 6} />
      <DotShape dot={dot} />
      {hasLabel && (
        <text
          className={styles.label}
          data-start={isStart ? "" : undefined}
          x={dot.x}
          y={dot.y + DOT_RADIUS + 16}
        >
          {dot.path.slice(dot.path.lastIndexOf("/") + 1)}
        </text>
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

// 고치는 파일은 네모, 테스트는 세모, 나머지는 동그라미다
function DotShape({ dot }: { dot: RingDot }) {
  if (dot.hop === 0) {
    const halfSide = DOT_RADIUS + 2;
    return (
      <rect
        className={styles.start}
        x={dot.x - halfSide}
        y={dot.y - halfSide}
        width={2 * halfSide}
        height={2 * halfSide}
        rx={3}
      />
    );
  }
  if (dot.test) {
    const top = `${dot.x},${dot.y - DOT_RADIUS - 1}`;
    const right = `${dot.x + DOT_RADIUS + 1},${dot.y + DOT_RADIUS}`;
    const left = `${dot.x - DOT_RADIUS - 1},${dot.y + DOT_RADIUS}`;
    return <path className={styles.test} d={`M${top} L${right} L${left} z`} />;
  }
  return <circle className={styles.file} cx={dot.x} cy={dot.y} r={DOT_RADIUS} />;
}
