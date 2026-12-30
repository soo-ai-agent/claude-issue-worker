import { type PointerEvent, type ReactNode, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { VIEW_HEIGHT, VIEW_WIDTH } from "@/features/brain/utils/graph-layout";
import styles from "./brain-graph.module.css";
import type { Point } from "@/types/shared";

const MIN_SCALE = 0.4;
const MAX_SCALE = 6;
const ZOOM_STEP = 1.15;

interface GraphPosition {
  scale: number;
  x: number;
  y: number;
}

const START_POSITION: GraphPosition = { scale: 1, x: 0, y: 0 };

interface GraphCanvasProps {
  label: string;
  legend: ReactNode;
  children: ReactNode;
}

export function GraphCanvas({ label, legend, children }: GraphCanvasProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [position, setPosition] = useState(START_POSITION);
  const dragPointRef = useRef<Point>(undefined);
  const hasMouse = window.matchMedia("(pointer: fine)").matches;

  // React 의 onWheel 은 passive 라 화면 스크롤을 막지 못해 휠 이벤트를 직접 단다
  useEffect(() => {
    const svg = svgRef.current;
    if (svg === null) {
      return;
    }
    const zoom = (event: WheelEvent) => {
      const screenToGraph = svg.getScreenCTM()?.inverse();
      if (screenToGraph === undefined) {
        return;
      }
      event.preventDefault();
      const pointer = new DOMPoint(event.clientX, event.clientY).matrixTransform(screenToGraph);
      const zoomRatio = event.deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP;
      setPosition((old) => zoomAtPointer(old, pointer, zoomRatio));
    };
    svg.addEventListener("wheel", zoom, { passive: false });
    return () => svg.removeEventListener("wheel", zoom);
  }, []);

  function startDrag(event: PointerEvent<SVGRectElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    dragPointRef.current = { x: event.clientX, y: event.clientY };
  }

  function drag(event: PointerEvent<SVGRectElement>) {
    const svg = svgRef.current;
    if (dragPointRef.current === undefined || svg === null) {
      return;
    }
    const unitPerPixel = Math.max(VIEW_WIDTH / svg.clientWidth, VIEW_HEIGHT / svg.clientHeight);
    const moveX = (event.clientX - dragPointRef.current.x) * unitPerPixel;
    const moveY = (event.clientY - dragPointRef.current.y) * unitPerPixel;
    dragPointRef.current = { x: event.clientX, y: event.clientY };
    setPosition((old) => ({ scale: old.scale, x: old.x + moveX, y: old.y + moveY }));
  }

  function endDrag() {
    dragPointRef.current = undefined;
  }

  return (
    <div className={styles.wrap}>
      <svg
        ref={svgRef}
        className={styles.graph}
        viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
        role="group"
        aria-label={label}
      >
        <rect
          className={styles.background}
          width={VIEW_WIDTH}
          height={VIEW_HEIGHT}
          onPointerDown={startDrag}
          onPointerMove={drag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        />
        <g transform={`translate(${position.x} ${position.y}) scale(${position.scale})`}>
          {children}
        </g>
      </svg>
      <div className={styles.footer}>
        {legend}
        {position === START_POSITION ? (
          <span className={styles.hint}>
            {hasMouse ? "휠로 확대, 빈 곳을 끌어 옮겨요" : "빈 곳을 끌어 옮겨요"}
          </span>
        ) : (
          <Button onClick={() => setPosition(START_POSITION)}>처음 크기로</Button>
        )}
      </div>
    </div>
  );
}

function zoomAtPointer(old: GraphPosition, pointer: Point, zoomRatio: number): GraphPosition {
  const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, old.scale * zoomRatio));
  return {
    scale,
    x: pointer.x - ((pointer.x - old.x) * scale) / old.scale,
    y: pointer.y - ((pointer.y - old.y) * scale) / old.scale,
  };
}
