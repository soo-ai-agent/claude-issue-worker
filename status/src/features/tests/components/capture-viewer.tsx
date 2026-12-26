import { type JSX, type KeyboardEvent, type RefObject, type SyntheticEvent, useId, useLayoutEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { useObjectUrl } from "@/features/tests/hooks/use-object-url";
import type { ViewerImage } from "@/features/tests/types/viewer-image";
import styles from "./capture-viewer.module.css";

interface CaptureViewerProps {
  readonly images: readonly ViewerImage[];
  readonly index: number;
  readonly onMove: (index: number) => void;
  readonly onClose: () => void;
}

const ZOOM_STEP: number = 1.25;
const ZOOM_MIN: number = 0.1;
const ZOOM_MAX: number = 4;
const LONG_RATIO: number = 2.5;

export function CaptureViewer({ images, index, onMove, onClose }: CaptureViewerProps): JSX.Element {
  const dialogRef: RefObject<HTMLDialogElement | null> = useRef<HTMLDialogElement>(null);
  const imageRef: RefObject<HTMLImageElement | null> = useRef<HTMLImageElement>(null);
  const stageRef: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement>(null);
  const titleId: string = useId();
  const [zoom, setZoom] = useState<number | null>(null);
  const image: ViewerImage = images[index];
  const url: string | null = useObjectUrl(image.blob);
  const isLong: boolean = image.height > image.width * LONG_RATIO;

  useLayoutEffect((): (() => void) | undefined => {
    const dialog: HTMLDialogElement | null = dialogRef.current;
    if (dialog === null) {
      return undefined;
    }
    dialog.showModal();
    return (): void => dialog.close();
  }, []);

  function move(step: number): void {
    const next: number = index + step;
    if (next >= 0 && next < images.length) {
      setZoom(null);
      onMove(next);
    }
  }

  const isSmallest: boolean = zoom !== null && zoom <= ZOOM_MIN;
  const isLargest: boolean = zoom !== null && zoom >= ZOOM_MAX;

  function zoomBy(factor: number): void {
    const shown: number = zoom ?? (imageRef.current === null ? 1 : imageRef.current.getBoundingClientRect().width / image.width);
    setZoom(Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, shown * factor)));
  }

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby={titleId}
      onCancel={(event: SyntheticEvent<HTMLDialogElement>): void => {
        event.preventDefault();
        onClose();
      }}
      onKeyDown={(event: KeyboardEvent<HTMLDialogElement>): void => {
        const isScrolling: boolean = zoom !== null && event.target === stageRef.current;
        if (!isScrolling && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
          event.preventDefault();
          move(event.key === "ArrowLeft" ? -1 : 1);
        }
      }}
    >
      <header className={styles.head}>
        <div className={styles.names}>
          <h3 id={titleId} className={styles.title}>{image.title}</h3>
          <p className={styles.file}>
            {image.name} · {image.width}×{image.height}
          </p>
        </div>
        <Button onClick={onClose}>닫기</Button>
      </header>
      <div className={styles.tools}>
        <div className={styles.group} role="group" aria-label="그림 넘기기">
          <Button disabled={index === 0} onClick={(): void => move(-1)} aria-label="이전 그림">← 이전</Button>
          <span className={styles.count} aria-live="polite">
            <span className="data-muted">{index + 1}</span> / <span className="data-muted">{images.length}</span>
          </span>
          <Button disabled={index === images.length - 1} onClick={(): void => move(1)} aria-label="다음 그림">다음 →</Button>
        </div>
        <div className={styles.group} role="group" aria-label="크기">
          <Button aria-pressed={zoom === null} onClick={(): void => setZoom(null)}>화면에 맞춤</Button>
          <Button aria-pressed={zoom === 1} onClick={(): void => setZoom(1)}>실제 크기</Button>
          {/* 끝에서 disabled 로 바꾸면 키보드 포커스가 버튼에서 떨어진다 */}
          <Button aria-disabled={isSmallest} onClick={(): void => zoomBy(1 / ZOOM_STEP)} aria-label="더 작게">−</Button>
          <span className={styles.count} aria-live="polite">{zoom === null ? "맞춤" : `${Math.round(zoom * 100)}%`}</span>
          <Button aria-disabled={isLargest} onClick={(): void => zoomBy(ZOOM_STEP)} aria-label="더 크게">+</Button>
        </div>
        {url === null ? <></> : <a className={styles.origin} href={url} target="_blank" rel="noopener noreferrer">새 탭에서 원본 열기</a>}
      </div>
      <div ref={stageRef} className={styles.stage} data-fit={zoom === null ? (isLong ? "width" : "all") : undefined} tabIndex={0} role="group" aria-label="그림. 크게 볼 때는 방향키로 움직여요">
        {url === null
          ? <></>
          : (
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
