import { type KeyboardEvent, type SyntheticEvent, useId, useLayoutEffect, useRef, useState, type JSX, type RefObject } from "react";

import { Button } from "@/components/ui/button";
import styles from "@/features/tests/components/capture-viewer.module.css";
import { useObjectUrl } from "@/features/tests/hooks/use-object-url";
import baseStyles from "@/components/ui/base.module.css";

export interface ViewerImage {
  name: string;
  title: string;
  blob: Blob;
  width: number;
  height: number;
}

interface CaptureViewerProps {
  images: ViewerImage[];
  index: number;
  onMove: (index: number) => void;
  onClose: () => void;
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
  const isSmallest: boolean = zoom !== null && zoom <= ZOOM_MIN;
  const isLargest: boolean = zoom !== null && zoom >= ZOOM_MAX;

  useLayoutEffect((): (() => void | undefined) => {
    const dialog: HTMLDialogElement | null = dialogRef.current;
    dialog?.showModal();
    return (): void | undefined => dialog?.close();
  }, []);

  function move(step: number): void {
    const nextIndex: number = index + step;
    if (nextIndex >= 0 && nextIndex < images.length) {
      setZoom(null);
      onMove(nextIndex);
    }
  }

  function zoomBy(factor: number): void {
    const newZoom: number = getShownZoom() * factor;
    setZoom(Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, newZoom)));
  }

  function getShownZoom(): number {
    if (zoom !== null) {
      return zoom;
    }
    const shownImage: HTMLImageElement | null = imageRef.current;
    return shownImage === null ? 1 : shownImage.getBoundingClientRect().width / image.width;
  }

  function getStageFit(): string | undefined {
    if (zoom !== null) {
      return undefined;
    }
    return image.height > image.width * LONG_RATIO ? "width" : "all";
  }

  function closeByEscape(event: SyntheticEvent<HTMLDialogElement>): void {
    event.preventDefault();
    onClose();
  }

  function moveByArrowKey(event: KeyboardEvent<HTMLDialogElement>): void {
    const isScrolling: boolean = zoom !== null && event.target === stageRef.current;
    if (isScrolling) {
      return;
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      move(-1);
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      move(1);
    }
  }

  return (
    <dialog ref={dialogRef} className={styles.dialog} aria-labelledby={titleId} onCancel={closeByEscape} onKeyDown={moveByArrowKey}>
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
          <Button disabled={index === 0} onClick={(): void => move(-1)} aria-label="이전 그림">
            ← 이전
          </Button>
          <span className={styles.count} aria-live="polite">
            <span className={baseStyles.dataMuted}>{index + 1}</span> / <span className={baseStyles.dataMuted}>{images.length}</span>
          </span>
          <Button disabled={index === images.length - 1} onClick={(): void => move(1)} aria-label="다음 그림">
            다음 →
          </Button>
        </div>
        <div className={styles.group} role="group" aria-label="크기">
          <Button aria-pressed={zoom === null} onClick={(): void => setZoom(null)}>
            화면에 맞춤
          </Button>
          <Button aria-pressed={zoom === 1} onClick={(): void => setZoom(1)}>
            실제 크기
          </Button>
          {/* 끝에서 disabled 로 바꾸면 키보드 포커스가 버튼에서 떨어진다 */}
          <Button aria-disabled={isSmallest} onClick={(): void => zoomBy(1 / ZOOM_STEP)} aria-label="더 작게">
            −
          </Button>
          <span className={styles.count} aria-live="polite">
            {zoom === null ? "맞춤" : `${Math.round(zoom * 100)}%`}
          </span>
          <Button aria-disabled={isLargest} onClick={(): void => zoomBy(ZOOM_STEP)} aria-label="더 크게">
            +
          </Button>
        </div>
        {url !== null ? (
          <a className={styles.origin} href={url} target="_blank" rel="noopener noreferrer">
            새 탭에서 원본 열기
          </a>
        ) : (
          <></>
        )}
      </div>
      <div ref={stageRef} className={styles.stage} data-fit={getStageFit()} tabIndex={0} role="group" aria-label="그림. 크게 볼 때는 방향키로 움직여요">
        {url !== null ? <img ref={imageRef} src={url} alt={`${image.title} 화면 캡처`} style={zoom === null ? undefined : { width: image.width * zoom }} /> : <></>}
      </div>
    </dialog>
  );
}
