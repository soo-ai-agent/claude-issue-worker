import type { JSX } from "react";

import { RingDotMark } from "@/features/impact/components/ring-dot";
import type { RingDot } from "@/features/impact/types/ring-dot";
import type { RingLayout } from "@/features/impact/types/ring-layout";
import type { RingLine } from "@/features/impact/types/ring-line";
import styles from "./file-impact.module.css";

// 점이 이보다 적으면 점 옆에 파일 이름을 적는다. 많으면 글자가 겹친다
const MAX_LABELS: number = 14;

interface RingsProps {
  readonly layout: RingLayout;
  readonly summary: string;
  readonly knownPaths: ReadonlySet<string>;
  readonly hrefOf: (path: string) => string;
}

interface Ring {
  readonly hop: number;
  readonly radius: number;
}

/**
 * 영향 범위를 원으로 그린 그림입니다. 낭독기에는 한 문장(summary)으로만 읽히고, 같은 내용은 아래 표와 목록이 글로 줘요.
 * 점은 마우스로 눌러 열 수 있고, 키보드로는 목록의 링크로 갑니다.
 */
export function Rings({layout, summary, knownPaths, hrefOf}: RingsProps): JSX.Element {
  const size: number = 2 * layout.half;
  const hasLabels: boolean = layout.dots.length <= MAX_LABELS;
  return (
    // 좁은 화면에서 그림을 폭에 맞춰 통째로 줄이면 글자와 점이 읽을 수도 누를 수도 없게 작아진다. 4분의 3 아래로는 줄이지 않고 칸 안에서 옆으로 민다.
    // 밀리는 칸은 키보드로도 밀 수 있게 포커스를 받는다
    <div className={styles.scroll} tabIndex={0} role="group" aria-label="영향 범위 그림. 화면이 좁으면 옆으로 밀어서 볼 수 있어요">
      <svg
        className={styles.graph}
        viewBox={`${-layout.half} ${-layout.half} ${size} ${size}`}
        role="img"
        aria-label={summary}
        // 그림의 크기는 점의 수로 정해져 CSS 에 미리 적을 수 없다. 폭의 위아래 한도만 여기서 준다
        style={{ maxWidth: Math.max(320, size), minWidth: Math.min(size, Math.max(320, size * 0.75)) }}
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
          <RingDotMark key={dot.path} dot={dot} hasLabel={hasLabels} href={knownPaths.has(dot.path) ? `#${hrefOf(dot.path)}` : null} />
        ))}
      </svg>
    </div>
  );
}
