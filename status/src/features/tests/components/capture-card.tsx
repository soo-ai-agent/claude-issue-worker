import { Button } from "@/components/ui/button";
import { useObjectUrl } from "@/features/tests/hooks/use-object-url";
import type { CaptureShot } from "@/features/tests/types/capture-shot";
import { getFrameRatio, isCutInFrame } from "@/features/tests/utils/tests";
import styles from "./tests.module.css";

export function CaptureCard({
  shot,
  onOpen,
}: {
  shot: CaptureShot;
  onOpen: (name: string) => void;
}) {
  const url = useObjectUrl(shot.blob);
  const isCut = isCutInFrame(shot.width, shot.height);
  return (
    <figure className={styles.capture}>
      <Button
        className={styles.shot}
        style={{ aspectRatio: getFrameRatio(shot.width, shot.height) }}
        aria-label={`${shot.title} 화면 캡처 크게 보기`}
        onClick={() => onOpen(shot.name)}
      >
        {url === null ? null : <img src={url} alt="" style={{ maxWidth: shot.width }} />}
        {isCut && <span className={styles.cut}>아래로 더 있어요</span>}
      </Button>
      <figcaption>
        {shot.title === shot.name ? null : (
          <span className={styles.captureTitle}>{shot.title}</span>
        )}
        {shot.step === null ? null : (
          <span className={styles.captureSteps}>
            <span className={styles.captureLabel}>하는 일</span> {shot.step.steps}
          </span>
        )}
        {shot.title === shot.name && <span>{shot.name}</span>}
      </figcaption>
    </figure>
  );
}
