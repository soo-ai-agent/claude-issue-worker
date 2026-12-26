import type { JSX } from "react";

import { useObjectUrl } from "@/features/tests/hooks/use-object-url";
import type { Capture } from "@/features/tests/types/capture";
import styles from "./tests.module.css";

export function CaptureFile({ capture }: { readonly capture: Capture }): JSX.Element {
  const url: string | null = useObjectUrl(capture.loaded?.blob ?? null);
  return (
    <li>
      <span className="data">{capture.name}</span>
      {capture.loaded === null ? <span className={styles.warn}>읽지 못했어요.</span> : <></>}
      {capture.loaded !== null && url !== null
        ? <a href={url} target="_blank" rel="noopener noreferrer">새 탭에서 열기<span className="sr-only"> — {capture.name}</span></a>
        : <></>}
    </li>
  );
}
