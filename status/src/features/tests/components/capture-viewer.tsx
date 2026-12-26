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

// 한 번 누를 때 커지고 작아지는 배율
const ZOOM_STEP: number = 1.25;
const ZOOM_MIN: number = 0.1;
const ZOOM_MAX: number = 4;
// 세로가 가로의 이 배수를 넘으면 아주 긴 그림이다. 휴대폰 화면(약 2.2배)과 세로로 선 태블릿은 한 화면에 다 들어온다
const LONG_RATIO: number = 2.5;

/**
 * 캡처를 크게 보는 창입니다. 그려지는 동안 열려 있습니다.
 *
 * 브라우저의 dialog 가 포커스를 창 안에 가두고 Esc 로 닫으며, 닫히면 포커스를 누른 그림으로 돌려줍니다.
 * ←→ 키로 이전/다음 그림으로 넘깁니다.
 */
export function CaptureViewer({ images, index, onMove, onClose }: CaptureViewerProps): JSX.Element {
  const dialogRef: RefObject<HTMLDialogElement | null> = useRef<HTMLDialogElement>(null);
  const imageRef: RefObject<HTMLImageElement | null> = useRef<HTMLImageElement>(null);
  const stageRef: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement>(null);
  const titleId: string = useId();
  // null 이면 화면에 맞춤, 숫자면 실제 크기의 몇 배인지(1 = 100%)
  const [zoom, setZoom] = useState<number | null>(null);
  const image: ViewerImage = images[index];
  const url: string | null = useObjectUrl(image.blob);
  // 아주 긴 그림은 높이까지 맞추면 실처럼 가늘어져, 폭만 맞추고 아래로 스크롤한다
  const isLong: boolean = image.height > image.width * LONG_RATIO;

  // 네이티브 <dialog> 를 모달(포커스 가두기, 뒤 화면 막기)로 여는 방법은 showModal() 뿐이라 ref 로 부른다.
  // 화면에서 빠지기 전에 닫아야 브라우저가 포커스를 창을 연 자리로 돌려준다. 그래서 layout effect 다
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
    // 맞춤 상태에서는 지금 보이는 크기에서 시작한다. 그려진 그림의 폭은 ref 로 잰다
    const shown: number = zoom ?? (imageRef.current === null ? 1 : imageRef.current.getBoundingClientRect().width / image.width);
    setZoom(Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, shown * factor)));
  }

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby={titleId}
      // close 이벤트는 정리 함수의 dialog.close() 에도 불려, StrictMode 에서 열자마자 닫힌다. Esc 는 cancel 로 받는다
      onCancel={(event: SyntheticEvent<HTMLDialogElement>): void => {
        event.preventDefault();
        onClose();
      }}
      onKeyDown={(event: KeyboardEvent<HTMLDialogElement>): void => {
        // 크게 보는 그림에 포커스가 있으면 방향키는 그림을 움직이는 데 쓴다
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
          {/* 끝에서 disabled 로 바꾸면 키보드 포커스가 버튼에서 떨어진다. aria-disabled 로만 알리고, 눌러도 배율은 끝에서 멈춘다 */}
          <Button aria-disabled={isSmallest} onClick={(): void => zoomBy(1 / ZOOM_STEP)} aria-label="더 작게">−</Button>
          <span className={styles.count} aria-live="polite">{zoom === null ? "맞춤" : `${Math.round(zoom * 100)}%`}</span>
          <Button aria-disabled={isLargest} onClick={(): void => zoomBy(ZOOM_STEP)} aria-label="더 크게">+</Button>
        </div>
        {url === null ? <></> : <a className={styles.origin} href={url} target="_blank" rel="noopener noreferrer">새 탭에서 원본 열기</a>}
      </div>
      {/* 큰 그림은 이 안에서 스크롤한다. 키보드로도 스크롤하게 포커스를 받는다 */}
      <div ref={stageRef} className={styles.stage} data-fit={zoom === null ? (isLong ? "width" : "all") : undefined} tabIndex={0} role="group" aria-label="그림. 크게 볼 때는 방향키로 움직여요">
        {url === null
          ? <></>
          : (
            <img
              ref={imageRef}
              src={url}
              alt={`${image.title} 화면 캡처`}
              // 배율에 따라 달라지는 폭은 CSS 파일에 적을 수 없어 style 로 넘긴다
              style={zoom === null ? undefined : { width: image.width * zoom }}
            />
          )}
      </div>
    </dialog>
  );
}
