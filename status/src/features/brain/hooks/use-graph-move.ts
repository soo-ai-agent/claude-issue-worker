import { type PointerEvent, type RefObject, useEffect, useRef, useState } from "react";

import { VIEW_HEIGHT, VIEW_WIDTH } from "@/features/brain/hooks/use-brain-graph";
import type { Point } from "@/types/point";

const MIN_SCALE: number = 0.4;
const MAX_SCALE: number = 6;
const ZOOM_STEP: number = 1.15;

export interface GraphPosition {
  readonly scale: number;
  readonly x: number;
  readonly y: number;
}

const START_POSITION: GraphPosition = { scale: 1, x: 0, y: 0 };

export interface GraphMove {
  readonly svgRef: RefObject<SVGSVGElement | null>;
  readonly position: GraphPosition;
  readonly isMoved: boolean;
  readonly startDrag: (event: PointerEvent<SVGRectElement>) => void;
  readonly drag: (event: PointerEvent<SVGRectElement>) => void;
  readonly endDrag: () => void;
  readonly reset: () => void;
}

function zoomAtPointer(old: GraphPosition, pointer: Point, zoomRatio: number): GraphPosition {
  const scale: number = Math.min(MAX_SCALE, Math.max(MIN_SCALE, old.scale * zoomRatio));
  return {
    scale: scale,
    x: pointer.x - ((pointer.x - old.x) * scale) / old.scale,
    y: pointer.y - ((pointer.y - old.y) * scale) / old.scale,
  };
}

export function useGraphMove(): GraphMove {
  const svgRef: RefObject<SVGSVGElement | null> = useRef<SVGSVGElement>(null);
  const dragPointRef: RefObject<Point | null> = useRef<Point | null>(null);
  const [position, setPosition] = useState<GraphPosition>(START_POSITION);

  // React 의 onWheel 은 passive 라 화면 스크롤을 막지 못해 휠 이벤트를 직접 단다
  useEffect(() => {
    const svg: SVGSVGElement | null = svgRef.current;
    if (svg === null) {
      return undefined;
    }
    const zoom: (event: WheelEvent) => void = (event: WheelEvent): void => {
      const screenToGraph: DOMMatrix | null = svg.getScreenCTM()?.inverse() ?? null;
      if (screenToGraph === null) {
        return;
      }
      event.preventDefault();
      const pointer: DOMPoint = new DOMPoint(event.clientX, event.clientY).matrixTransform(screenToGraph);
      const zoomRatio: number = event.deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP;
      setPosition((old: GraphPosition): GraphPosition => zoomAtPointer(old, pointer, zoomRatio));
    };
    svg.addEventListener("wheel", zoom, { passive: false });
    return (): void => svg.removeEventListener("wheel", zoom);
  }, []);

  function startDrag(event: PointerEvent<SVGRectElement>): void {
    event.currentTarget.setPointerCapture(event.pointerId);
    dragPointRef.current = { x: event.clientX, y: event.clientY };
  }

  function drag(event: PointerEvent<SVGRectElement>): void {
    const svg: SVGSVGElement | null = svgRef.current;
    if (dragPointRef.current === null || svg === null) {
      return;
    }
    const unitPerPixel: number = Math.max(VIEW_WIDTH / svg.clientWidth, VIEW_HEIGHT / svg.clientHeight);
    const moveX: number = (event.clientX - dragPointRef.current.x) * unitPerPixel;
    const moveY: number = (event.clientY - dragPointRef.current.y) * unitPerPixel;
    dragPointRef.current = { x: event.clientX, y: event.clientY };
    setPosition((old: GraphPosition): GraphPosition => ({ ...old, x: old.x + moveX, y: old.y + moveY }));
  }

  function endDrag(): void {
    dragPointRef.current = null;
  }

  function reset(): void {
    setPosition(START_POSITION);
  }

  return {
    svgRef: svgRef,
    position: position,
    isMoved: position !== START_POSITION,
    startDrag: startDrag,
    drag: drag,
    endDrag: endDrag,
    reset: reset,
  };
}
