import {
  type KeyboardEvent,
  type SyntheticEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { Button } from "@/components/ui/button";
import { useObjectUrl } from "@/features/tests/hooks/use-object-url";
import type { ViewerImage } from "@/features/tests/types/viewer-image";
import styles from "./capture-viewer.module.css";

interface CaptureViewerProps {
  images: ViewerImage[];
  index: number;
  onMove: (index: number) => void;
  onClose: () => void;
}

const ZOOM_STEP = 1.25;
const ZOOM_MIN = 0.1;
const ZOOM_MAX = 4;
const LONG_RATIO = 2.5;

function getStageFit(image: ViewerImage, zoom: number | null): string | undefined {
  if (zoom !== null) {
    return undefined;
  }
  return image.height > image.width * LONG_RATIO ? "width" : "all";
}

function getFittedZoom(element: HTMLImageElement | null, image: ViewerImage): number {
  return element === null ? 1 : element.getBoundingClientRect().width / image.width;
}

export function CaptureViewer({ images, index, onMove, onClose }: CaptureViewerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const [zoom, setZoom] = useState<number | null>(null);
  const image = images[index];
  const url = useObjectUrl(image.blob);
  const isSmallest = zoom !== null && zoom <= ZOOM_MIN;
  const isLargest = zoom !== null && zoom >= ZOOM_MAX;

  useLayoutEffect((): (() => void) | undefined => {
    const dialog = dialogRef.current;
    if (dialog === null) {
      return undefined;
    }
    dialog.showModal();
    return () => dialog.close();
  }, []);

  function move(step: number) {
    const next = index + step;
    if (next >= 0 && next < images.length) {
      setZoom(null);
      onMove(next);
    }
  }

  function zoomBy(factor: number) {
    const shownZoom = zoom ?? getFittedZoom(imageRef.current, image);
    setZoom(Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, shownZoom * factor)));
  }

  function handleCancel(event: SyntheticEvent<HTMLDialogElement>) {
    event.preventDefault();
    onClose();
  }

  function moveByArrowKey(event: KeyboardEvent<HTMLDialogElement>) {
    const isScrolling = zoom !== null && event.target === stageRef.current;
    if (!isScrolling && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
      event.preventDefault();
      move(event.key === "ArrowLeft" ? -1 : 1);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby={titleId}
      onCancel={handleCancel}
      onKeyDown={moveByArrowKey}
    >
      <header className={styles.head}>
        <div className={styles.names}>
          <h3 id={titleId} className={styles.title}>
            {image.title}
          </h3>
          <p className={styles.file}>
            {image.name} · {image.width}×{image.height}
          </p>
        </div>
        <Button onClick={onClose}>닫기</Button>
      </header>
      <div className={styles.tools}>
        <div className={styles.group} role="group" aria-label="그림 넘기기">
          <Button disabled={index === 0} onClick={() => move(-1)} aria-label="이전 그림">
            ← 이전
          </Button>
          <span className={styles.count} aria-live="polite">
            <span className="data-muted">{index + 1}</span> /{" "}
            <span className="data-muted">{images.length}</span>
          </span>
          <Button
            disabled={index === images.length - 1}
            onClick={() => move(1)}
            aria-label="다음 그림"
          >
            다음 →
          </Button>
        </div>
        <div className={styles.group} role="group" aria-label="크기">
          <Button aria-pressed={zoom === null} onClick={() => setZoom(null)}>
            화면에 맞춤
          </Button>
          <Button aria-pressed={zoom === 1} onClick={() => setZoom(1)}>
            실제 크기
          </Button>
          {/* 끝에서 disabled 로 바꾸면 키보드 포커스가 버튼에서 떨어진다 */}
          <Button
            aria-disabled={isSmallest}
            onClick={() => zoomBy(1 / ZOOM_STEP)}
            aria-label="더 작게"
          >
            −
          </Button>
          <span className={styles.count} aria-live="polite">
            {zoom === null ? "맞춤" : `${Math.round(zoom * 100)}%`}
          </span>
          <Button aria-disabled={isLargest} onClick={() => zoomBy(ZOOM_STEP)} aria-label="더 크게">
            +
          </Button>
        </div>
        {url === null ? null : (
          <a className={styles.origin} href={url} target="_blank" rel="noopener noreferrer">
            새 탭에서 원본 열기
          </a>
        )}
      </div>
      <div
        ref={stageRef}
        className={styles.stage}
        data-fit={getStageFit(image, zoom)}
        tabIndex={0}
        role="group"
        aria-label="그림. 크게 볼 때는 방향키로 움직여요"
      >
        {url === null ? null : (
          <img
            ref={imageRef}
            src={url}
            alt={`${image.title} 화면 캡처`}
            style={zoom === null ? undefined : { width: image.width * zoom }}
          />
        )}
      </div>
    </dialog>
  );
}
