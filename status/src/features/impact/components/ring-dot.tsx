import type { JSX } from "react";

import { RingShape } from "@/features/impact/components/ring-shape";
import type { RingDot } from "@/features/impact/types/ring-dot";
import { baseNameOf, dotTitleOf } from "@/features/impact/utils/ring-view";
import styles from "./file-impact.module.css";

const DOT: number = 6;

interface RingDotMarkProps {
  readonly dot: RingDot;
  readonly hasLabel: boolean;
  readonly href: string | null;
}

export function RingDotMark({dot, hasLabel, href}: RingDotMarkProps): JSX.Element {
  const mark: JSX.Element = (
    <>
      <title>{dotTitleOf(dot)}</title>
      <circle className={styles.hit} cx={dot.x} cy={dot.y} r={DOT + 6} />
      <RingShape dot={dot} />
      {hasLabel || dot.hop === 0
        ? <text className={styles.label} data-start={dot.hop === 0 ? "" : undefined} x={dot.x} y={dot.y + DOT + 16}>{baseNameOf(dot.path)}</text>
        : <></>}
    </>
  );
  return href === null ? <g className={styles.dot}>{mark}</g> : <a className={styles.dot} href={href} tabIndex={-1}>{mark}</a>;
}
