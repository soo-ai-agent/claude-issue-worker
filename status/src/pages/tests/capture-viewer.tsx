// 캡처를 창에서 크게 본다. 앞뒤 그림으로 넘기고, 크기를 바꾼다
import {
  type KeyboardEvent,
  type SyntheticEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { Button } from "@/components/ui/button";
import styles from "@/features/tests/components/capture-viewer.module.css";
import { useObjectUrl } from "@/features/tests/hooks/use-object-url";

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

// 「더 크게」를 한 번 누를 때마다 커지는 배율
const ZOOM_STEP = 1.25;
const ZOOM_MIN = 0.1;
const ZOOM_MAX = 4;
// 높이가 폭의 이 배수를 넘으면 긴 그림이다
const LONG_RATIO = 2.5;

export function CaptureViewer({ images, index, onMove, onClose }: CaptureViewerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  // 그림의 배율. 1 이 실제 크기이고, null 이면 화면에 맞춘다
  const [zoom, setZoom] = useState<number | null>(null);
  const image = images[index];
  const url = useObjectUrl(image.blob);
  const isSmallest = zoom !== null && zoom <= ZOOM_MIN;
  const isLargest = zoom !== null && zoom >= ZOOM_MAX;

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  function move(step: number) {
    const nextIndex = index + step;
    if (nextIndex >= 0 && nextIndex < images.length) {
      setZoom(null);
      onMove(nextIndex);
    }
  }

  function zoomBy(factor: number) {
    const newZoom = getShownZoom() * factor;
    setZoom(Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, newZoom)));
  }

  // 지금 보이는 배율. 화면에 맞춘 그림은 그려진 폭을 재서 안다
  function getShownZoom(): number {
    if (zoom !== null) {
      return zoom;
    }
    const shownImage = imageRef.current;
    return shownImage === null ? 1 : shownImage.getBoundingClientRect().width / image.width;
  }

  // 긴 그림은 폭만 맞추고 아래로 내려 보게 한다
  function getStageFit(): string | undefined {
    if (zoom !== null) {
      return undefined;
    }
    return image.height > image.width * LONG_RATIO ? "width" : "all";
  }

  function closeByEscape(event: SyntheticEvent<HTMLDialogElement>) {
    event.preventDefault();
    onClose();
  }

  function moveByArrowKey(event: KeyboardEvent<HTMLDialogElement>) {
    // 크게 본 그림 위에서는 방향키가 그림을 움직인다
    const isScrolling = zoom !== null && event.target === stageRef.current;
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
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby={titleId}
      onCancel={closeByEscape}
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
        {url !== null && (
          <a className={styles.origin} href={url} target="_blank" rel="noopener noreferrer">
            새 탭에서 원본 열기
          </a>
        )}
      </div>
      <div
        ref={stageRef}
        className={styles.stage}
        data-fit={getStageFit()}
        tabIndex={0}
        role="group"
        aria-label="그림. 크게 볼 때는 방향키로 움직여요"
      >
        {url !== null && (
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
