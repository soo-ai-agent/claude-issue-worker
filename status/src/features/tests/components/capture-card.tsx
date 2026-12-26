import type { JSX } from "react";

import { Button } from "@/components/ui/button";
import { useObjectUrl } from "@/features/tests/hooks/use-object-url";
import type { CaptureShot } from "@/features/tests/types/capture-shot";
import { frameRatioOf, isCutInFrame } from "@/features/tests/utils/tests";
import styles from "./tests.module.css";

/** 캡처 그림 한 장의 카드입니다. 누르면 크게 봐요. */
export function CaptureCard({ shot, onOpen }: { readonly shot: CaptureShot; readonly onOpen: (name: string) => void }): JSX.Element {
  const url: string | null = useObjectUrl(shot.blob);
  const isCut: boolean = isCutInFrame(shot.width, shot.height);
  return (
    <figure className={styles.capture}>
      {/* 틀은 그림의 실제 비율 그대로다. 아주 긴 그림만 위쪽을 보이고, 눌러서 전부 본다 */}
      {/* 틀의 비율과 그림의 최대 폭은 그림마다 다른 숫자라 CSS 파일에 적을 수 없어 style 로 넘긴다 */}
      <Button
        className={styles.shot}
        style={{ aspectRatio: frameRatioOf(shot.width, shot.height) }}
        aria-label={`${shot.title} 화면 캡처 크게 보기`}
        onClick={(): void => onOpen(shot.name)}
      >
        {/* 작은 그림은 틀 폭까지 늘리지 않는다. 늘리면 뭉개진다 */}
        {url === null ? <></> : <img src={url} alt="" style={{ maxWidth: shot.width }} />}
        {isCut ? <span className={styles.cut}>아래로 더 있어요</span> : <></>}
      </Button>
      <figcaption>
        {/* 보고에서 찾은 테스트 이름이 가장 읽기 쉽다. 못 찾으면 폴더 이름을 풀어 쓴다 */}
        {shot.title === shot.name ? <></> : <span className={styles.captureTitle}>{shot.title}</span>}
        {shot.step === null ? <></> : <span className={styles.captureSteps}><span className={styles.captureLabel}>하는 일</span> {shot.step.steps}</span>}
        {/* 테스트 이름이 있으면 파일 이름은 같은 말이라 크게 보는 창에만 둔다 */}
        {shot.title === shot.name ? <span>{shot.name}</span> : <></>}
      </figcaption>
    </figure>
  );
}
