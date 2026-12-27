import { RingShape } from "@/features/impact/components/ring-shape";
import type { RingDot } from "@/features/impact/types/ring-dot";
import { getFileName, makeDotTitle } from "@/features/impact/utils/ring-view";
import styles from "./file-impact.module.css";

const DOT_RADIUS = 6;

interface RingDotMarkProps {
  dot: RingDot;
  hasLabel: boolean;
  href: string | null;
}

export function RingDotMark({ dot, hasLabel, href }: RingDotMarkProps) {
  const mark = (
    <>
      <title>{makeDotTitle(dot)}</title>
      <circle className={styles.hit} cx={dot.x} cy={dot.y} r={DOT_RADIUS + 6} />
      <RingShape dot={dot} />
      {(hasLabel || dot.hop === 0) && (
        <text
          className={styles.label}
          data-start={dot.hop === 0 ? "" : undefined}
          x={dot.x}
          y={dot.y + DOT_RADIUS + 16}
        >
          {getFileName(dot.path)}
        </text>
      )}
    </>
  );
  return href === null ? (
    <g className={styles.dot}>{mark}</g>
  ) : (
    <a className={styles.dot} href={href} tabIndex={-1}>
      {mark}
    </a>
  );
}
