import type { JSX } from "react";

import { useObjectUrl } from "@/features/tests/hooks/use-object-url";
import type { Capture } from "@/features/tests/types/capture";
import styles from "./tests.module.css";

/** 그리지 못한 캡처 한 줄입니다: 그림이 아닌 파일(글 파일 등)은 새 탭에서 열고, 읽지 못한 파일은 그렇다고 알려요. */
export function CaptureFile({ capture }: { readonly capture: Capture }): JSX.Element {
  const url: string | null = useObjectUrl(capture.loaded?.blob ?? null);
  return (
    <li>
      <span className="data">{capture.name}</span>
      {capture.loaded === null
        ? <span className={styles.warn}>읽지 못했어요.</span>
        : url === null ? <></> : <a href={url} target="_blank" rel="noopener noreferrer">새 탭에서 열기<span className="sr-only"> — {capture.name}</span></a>}
    </li>
  );
}
