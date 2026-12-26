import type { JSX } from "react";

import { RingShape } from "@/features/impact/components/ring-shape";
import type { RingDot } from "@/features/impact/types/ring-dot";
import { baseNameOf, dotTitleOf } from "@/features/impact/utils/ring-view";
import styles from "./file-impact.module.css";

const DOT: number = 6;

interface RingDotMarkProps {
  readonly dot: RingDot;
  // 점 옆에 파일 이름을 적을지. 점이 많으면 글자가 겹쳐 적지 않는다
  readonly hasLabel: boolean;
  // 누르면 갈 주소. 파일 목록에 없는 경로면 null(링크로 그리지 않는다)
  readonly href: string | null;
}

/** 그림의 점 하나와 그 이름표입니다. 파일 목록에 있는 경로만 눌러서 열 수 있어요. */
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
  // 표에서 온 경로는 파일 목록에 있을 때만 링크다
  return href === null ? <g className={styles.dot}>{mark}</g> : <a className={styles.dot} href={href} tabIndex={-1}>{mark}</a>;
}
